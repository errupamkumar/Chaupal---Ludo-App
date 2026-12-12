/**
 * Connects the match socket and the REST API to the store: server messages become actions, player
 * intents become protocol messages. One instance per app. The server address can change at any
 * time (Settings); the next connection then uses the new address and its own guest session.
 */
import type { Dispatch } from '@reduxjs/toolkit';
import { ApiClient } from '../../core/network/apiClient';
import { AuthClient, sessionKeyFor } from '../../core/network/authClient';
import type { Endpoints } from '../../core/network/endpoints';
import { MatchSocket, type SocketFactory } from '../../core/network/matchSocket';
import type { KeyValueStore } from '../../core/storage/kvStore';
import type { LudoMove } from '../../games/ludo/engine/types';
import {
  connectionChanged,
  onlineFailed,
  onlineLeft,
  onlineStarted,
  ownReactionShown,
  serverMessageReceived,
  type OnlineGameId,
  type OnlineState,
} from './onlineSlice';

export interface OnlineServiceDeps {
  readonly endpoints: () => Endpoints;
  readonly storage: KeyValueStore;
  readonly dispatch: Dispatch;
  readonly getState: () => OnlineState;
  readonly socketFactory: SocketFactory;
  readonly fetchFn?: typeof fetch;
}

/** The name and avatar shown to other players. */
export interface PublicProfile {
  readonly name: string;
  readonly avatar: string;
}

export interface WalletInfo {
  readonly coins: number;
  readonly xp: number;
  readonly dailyClaimed: boolean;
  readonly dailyStreak: number;
  readonly dailyCoins: number;
  readonly nextStreak: number;
}

export interface DailyClaim {
  readonly granted: boolean;
  readonly streak: number;
  readonly coins: number;
  readonly balance: number;
}

export interface BoardRow {
  readonly rank: number;
  readonly name: string;
  readonly avatar: string;
  readonly wins: number;
  readonly you: boolean;
}

export interface WeeklyBoardInfo {
  readonly week: string;
  readonly top: readonly BoardRow[];
  readonly you: BoardRow | null;
}

const OPEN_TIMEOUT_MS = 10_000;

export class OnlineService {
  private authClient: AuthClient | null = null;
  private readonly api: ApiClient;
  private socket: MatchSocket | null = null;
  private socketUrl: string | null = null;
  /** One connection attempt at a time, even if the player taps twice. */
  private connecting: Promise<MatchSocket> | null = null;
  /** The seq a move was last sent for: at most one move per update. */
  private lastSentSeq: number | null = null;
  /** The profile sent with the last queue request, to re-join after a reconnect. */
  private queueProfile: PublicProfile | undefined;

  constructor(private readonly deps: OnlineServiceDeps) {
    this.api = new ApiClient(() => this.auth(), deps.fetchFn);
  }

  /** The guest session for the current server (a new server gets its own session). */
  private auth(): AuthClient {
    const base = this.deps.endpoints().apiBaseUrl;
    if (!this.authClient || this.authClient.baseUrl !== base) {
      this.authClient = new AuthClient(
        base,
        this.deps.storage,
        this.deps.fetchFn,
        Date.now,
        sessionKeyFor(base),
      );
    }
    return this.authClient;
  }

  private ensureConnected(): Promise<MatchSocket> {
    const url = this.deps.endpoints().realtimeUrl;
    if (this.socket && this.socketUrl !== url) {
      this.socket.close(); // the server changed in Settings
      this.socket = null;
    }
    if (this.socket) {
      return Promise.resolve(this.socket);
    }
    if (!this.connecting) {
      this.connecting = this.connect(url).finally(() => {
        this.connecting = null;
      });
    }
    return this.connecting;
  }

  private async connect(url: string): Promise<MatchSocket> {
    const { dispatch } = this.deps;
    const auth = this.auth();
    try {
      await auth.session();
    } catch {
      dispatch(onlineFailed('OFFLINE'));
      throw new Error('offline');
    }
    let openedBefore = false;
    const socket = new MatchSocket({
      url,
      getAccessToken: () => auth.accessToken(),
      factory: this.deps.socketFactory,
      onMessage: message => {
        if (message.type === 'error') {
          this.lastSentSeq = null; // the move did not count; let the player try again
        }
        dispatch(serverMessageReceived(message));
        const { matchId, phase } = this.deps.getState();
        // Resume the current match after reconnects, but not once it is over (FR-08).
        socket.followMatch(phase === 'over' ? null : matchId);
      },
      onStatus: status => {
        if (status === 'open') {
          this.lastSentSeq = null; // a move sent into a dead socket may be retried
          const { phase, queuePreset } = this.deps.getState();
          if (openedBefore && phase === 'queued' && queuePreset) {
            // A dropped connection takes us out of the queue on the server: join again.
            socket.send('queue.join', { preset: queuePreset, profile: this.queueProfile });
          }
          openedBefore = true;
        }
        dispatch(connectionChanged(status));
      },
    });
    this.socket = socket;
    this.socketUrl = url;
    await socket.connect();
    return socket;
  }

  private async whenOpen(action: (socket: MatchSocket) => void): Promise<void> {
    let socket: MatchSocket;
    try {
      socket = await this.ensureConnected();
    } catch {
      return; // onlineFailed was dispatched
    }
    if (this.deps.getState().connection !== 'open') {
      await new Promise<void>(resolve => {
        const started = Date.now();
        const poll = () => {
          if (
            this.deps.getState().connection === 'open' ||
            Date.now() - started > OPEN_TIMEOUT_MS
          ) {
            resolve();
          } else {
            setTimeout(poll, 50);
          }
        };
        poll();
      });
    }
    if (this.deps.getState().connection === 'open') {
      action(socket);
    } else {
      this.deps.dispatch(onlineFailed('OFFLINE'));
    }
  }

  /** FR-07: a private room for a friend, with a code to share. */
  async createRoom(game: OnlineGameId, config: unknown, profile?: PublicProfile): Promise<void> {
    this.deps.dispatch(onlineStarted());
    this.lastSentSeq = null;
    await this.whenOpen(socket => socket.send('room.create', { game, config, profile }));
  }

  async joinRoom(code: string, profile?: PublicProfile): Promise<void> {
    this.deps.dispatch(onlineStarted({ joinCode: code }));
    this.lastSentSeq = null;
    await this.whenOpen(socket => socket.send('room.join', { code, profile }));
  }

  /** FR-07 matchmaking: wait at a quick-match table; computers fill it if nobody comes. */
  async quickMatch(preset: string, profile?: PublicProfile): Promise<void> {
    this.deps.dispatch(onlineStarted({ queuePreset: preset }));
    this.lastSentSeq = null;
    this.queueProfile = profile;
    await this.whenOpen(socket => socket.send('queue.join', { preset, profile }));
  }

  /**
   * Sends a move with the sequence number of the last update seen (replay protection). A second
   * move for the same update (double tap, auto-move racing a tap) is not sent.
   */
  move(move: LudoMove): void {
    const { matchId, seq } = this.deps.getState();
    if (!this.socket || !matchId || seq === null || seq === this.lastSentSeq) {
      return;
    }
    if (this.socket.send('match.move', { move }, { matchId, seq })) {
      this.lastSentSeq = seq;
    }
  }

  /** FR-12: an emoji reaction or quick-chat line to the others at the table. */
  react(emote: string): void {
    const { matchId } = this.deps.getState();
    if (this.socket && matchId && this.socket.send('match.react', { emote }, { matchId })) {
      this.deps.dispatch(ownReactionShown(emote));
    }
  }

  /** Leaves the queue or match (the server then plays our seat), closes and resets. */
  leave(): void {
    const { matchId, phase } = this.deps.getState();
    if (this.socket && phase === 'queued') {
      this.socket.send('queue.leave', {});
    }
    if (this.socket && matchId) {
      this.socket.send('room.leave', {}, { matchId });
    }
    this.socket?.close();
    this.socket = null;
    this.lastSentSeq = null;
    this.deps.dispatch(onlineLeft());
  }

  // --- REST (FR-10 wallet and daily reward, FR-14 leaderboard) -----------------------------

  wallet(): Promise<WalletInfo> {
    return this.api.get<WalletInfo>('/api/v1/wallet');
  }

  claimDaily(): Promise<DailyClaim> {
    return this.api.post<DailyClaim>('/api/v1/rewards/daily');
  }

  weeklyBoard(): Promise<WeeklyBoardInfo> {
    return this.api.get<WeeklyBoardInfo>('/api/v1/leaderboard/weekly?limit=50');
  }

  /** The name and avatar shown on leaderboards (the server cleans them). */
  saveProfile(profile: PublicProfile): Promise<PublicProfile> {
    return this.api.put<PublicProfile>('/api/v1/profile', profile);
  }
}
