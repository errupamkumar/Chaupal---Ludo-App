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

export class OnlineService {
  private readonly auth: AuthClient;
  private socket: MatchSocket | null = null;

  constructor(private readonly deps: OnlineServiceDeps) {
    this.auth = new AuthClient(deps.apiBaseUrl, deps.storage, deps.fetchFn);
  }

  /** Opens the connection, then runs `then` once it is ready to send. */
  private async ensureConnected(): Promise<MatchSocket> {
    if (this.socket) {
      return this.socket;
    }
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
        dispatch(serverMessageReceived(message));
        const matchId = this.deps.getState().matchId;
        socket.followMatch(matchId);
      },
      onStatus: status => dispatch(connectionChanged(status)),
    });
    this.socket = socket;
    await socket.connect();
    return socket;
  }

  private async whenOpen(action: (socket: MatchSocket) => void): Promise<void> {
    const socket = await this.ensureConnected();
    if (this.deps.getState().connection === 'open') {
      action(socket);
      return;
    }
    await new Promise<void>(resolve => {
      const started = Date.now();
      const poll = () => {
        if (this.deps.getState().connection === 'open' || Date.now() - started > 10_000) {
          resolve();
        } else {
          setTimeout(poll, 50);
        }
      };
      poll();
    });
    if (this.deps.getState().connection === 'open') {
      action(socket);
    } else {
      this.deps.dispatch(onlineFailed('OFFLINE'));
    }
  }

  async createRoom(config: LudoConfig): Promise<void> {
    this.deps.dispatch(onlineStarted());
    await this.whenOpen(socket => socket.send('room.create', { game: 'ludo', config }));
  }

  async joinRoom(code: string): Promise<void> {
    this.deps.dispatch(onlineStarted());
    await this.whenOpen(socket => socket.send('room.join', { code }));
  }

  /** Sends a move with the sequence number of the last update seen (replay protection). */
  move(move: LudoMove): void {
    const { matchId, seq } = this.deps.getState();
    if (this.socket && matchId && seq !== null) {
      this.socket.send('match.move', { move }, { matchId, seq });
    }
  }

  leave(): void {
    this.socket?.close();
    this.socket = null;
    this.deps.dispatch(onlineLeft());
  }
}
