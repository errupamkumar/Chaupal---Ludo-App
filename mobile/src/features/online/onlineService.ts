/**
 * Connects the match socket to the store: server messages become actions, user intents become
 * protocol messages. One instance per app.
 */
import type { Dispatch } from '@reduxjs/toolkit';
import { AuthClient } from '../../core/network/authClient';
import { MatchSocket, type SocketFactory } from '../../core/network/matchSocket';
import type { KeyValueStore } from '../../core/storage/kvStore';
import type { LudoConfig, LudoMove } from '../../games/ludo/engine/types';
import {
  connectionChanged,
  onlineFailed,
  onlineLeft,
  onlineStarted,
  serverMessageReceived,
  type OnlineState,
} from './onlineSlice';

export interface OnlineServiceDeps {
  readonly apiBaseUrl: string;
  readonly realtimeUrl: string;
  readonly storage: KeyValueStore;
  readonly dispatch: Dispatch;
  readonly getState: () => OnlineState;
  readonly socketFactory: SocketFactory;
  readonly fetchFn?: typeof fetch;
}

const OPEN_TIMEOUT_MS = 10_000;

export class OnlineService {
  private readonly auth: AuthClient;
  private socket: MatchSocket | null = null;
  /** One connection attempt at a time, even if the player taps twice. */
  private connecting: Promise<MatchSocket> | null = null;
  /** The seq a move was last sent for: at most one move per update. */
  private lastSentSeq: number | null = null;

  constructor(private readonly deps: OnlineServiceDeps) {
    this.auth = new AuthClient(deps.apiBaseUrl, deps.storage, deps.fetchFn);
  }

  private ensureConnected(): Promise<MatchSocket> {
    if (this.socket) {
      return Promise.resolve(this.socket);
    }
    if (!this.connecting) {
      this.connecting = this.connect().finally(() => {
        this.connecting = null;
      });
    }
    return this.connecting;
  }

  private async connect(): Promise<MatchSocket> {
    const { dispatch } = this.deps;
    try {
      await this.auth.session();
    } catch {
      dispatch(onlineFailed('OFFLINE'));
      throw new Error('offline');
    }
    const socket = new MatchSocket({
      url: this.deps.realtimeUrl,
      getAccessToken: async () => (await this.auth.session()).accessToken,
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
        }
        dispatch(connectionChanged(status));
      },
    });
    this.socket = socket;
    await socket.connect();
    return socket;
  }

  private async whenOpen(action: (socket: MatchSocket) => void): Promise<void> {
    const socket = await this.ensureConnected();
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

  async createRoom(config: LudoConfig): Promise<void> {
    this.deps.dispatch(onlineStarted());
    this.lastSentSeq = null;
    await this.whenOpen(socket => socket.send('room.create', { game: 'ludo', config }));
  }

  async joinRoom(code: string): Promise<void> {
    this.deps.dispatch(onlineStarted({ joinCode: code }));
    this.lastSentSeq = null;
    await this.whenOpen(socket => socket.send('room.join', { code }));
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

  /** Tells the server (it then plays our seat automatically), closes and resets. */
  leave(): void {
    const { matchId } = this.deps.getState();
    if (this.socket && matchId) {
      this.socket.send('room.leave', {}, { matchId });
    }
    this.socket?.close();
    this.socket = null;
    this.lastSentSeq = null;
    this.deps.dispatch(onlineLeft());
  }
}
