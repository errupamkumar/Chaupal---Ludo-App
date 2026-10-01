/**
 * WebSocket client for the v1 match protocol (FR-07, FR-08): heartbeat, exponential-backoff
 * reconnect with jitter, and resume of the current match after a reconnect. Transport, timers and
 * randomness are injected so the behaviour is unit-tested without a network.
 */

export interface Envelope {
  readonly type: string;
  readonly version: number;
  readonly matchId?: string;
  readonly seq?: number;
  readonly payload: unknown;
}

export interface SocketLike {
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  send(data: string): void;
  close(): void;
}

export type SocketFactory = (url: string, accessToken: string) => SocketLike;

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

export interface MatchSocketOptions {
  readonly url: string;
  readonly getAccessToken: () => Promise<string>;
  readonly factory: SocketFactory;
  readonly onMessage: (message: Envelope) => void;
  readonly onStatus: (status: ConnectionStatus) => void;
  readonly timers?: Timers;
  readonly random?: () => number;
}

export const HEARTBEAT_MS = 10_000;
export const BACKOFF_BASE_MS = 500;
export const BACKOFF_MAX_MS = 8_000;
export const PROTOCOL_VERSION = 1;
/** Heartbeats without a pong before the connection is treated as dead (half-open sockets). */
export const MAX_MISSED_PONGS = 2;

/** Delay before reconnect attempt `attempt` (0-based): 0.5 s doubling to 8 s, 50–100 % jitter. */
export function backoffDelay(attempt: number, random: () => number): number {
  const ceiling = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** attempt);
  return Math.round(ceiling * (0.5 + random() * 0.5));
}

const defaultTimers: Timers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: handle => clearInterval(handle as ReturnType<typeof setInterval>),
};

export class MatchSocket {
  private socket: SocketLike | null = null;
  private open = false;
  private missedPongs = 0;
  private heartbeat: unknown = null;
  private reconnectTimer: unknown = null;
  private attempt = 0;
  private closedByUser = false;
  private resumeMatchId: string | null = null;
  private readonly timers: Timers;
  private readonly random: () => number;

  constructor(private readonly options: MatchSocketOptions) {
    this.timers = options.timers ?? defaultTimers;
    // eslint-disable-next-line no-restricted-properties -- reconnect jitter, not game randomness
    this.random = options.random ?? Math.random;
  }

  /** Remembers the match to resume after any reconnect (FR-08). */
  followMatch(matchId: string | null): void {
    this.resumeMatchId = matchId;
  }

  async connect(): Promise<void> {
    this.closedByUser = false;
    this.options.onStatus(this.attempt === 0 ? 'connecting' : 'reconnecting');
    let token: string;
    try {
      token = await this.options.getAccessToken();
    } catch {
      this.scheduleReconnect();
      return;
    }
    if (this.closedByUser) {
      return;
    }
    const socket = this.options.factory(this.options.url, token);
    this.socket = socket;
    socket.onopen = () => this.opened();
    socket.onmessage = event => this.received(event.data);
    socket.onclose = () => this.dropped(socket);
    socket.onerror = () => undefined; // onclose follows and handles reconnection
  }

  /** Sends if the connection is open (React Native's WebSocket throws while still connecting). */
  send(type: string, payload: unknown, extra: { matchId?: string; seq?: number } = {}): boolean {
    if (!this.socket || !this.open) {
      return false;
    }
    const envelope: Envelope = { type, version: PROTOCOL_VERSION, ...extra, payload };
    this.socket.send(JSON.stringify(envelope));
    return true;
  }

  close(): void {
    this.closedByUser = true;
    this.stopTimers();
    this.open = false;
    this.socket?.close();
    this.socket = null;
    this.options.onStatus('closed');
  }

  private opened(): void {
    this.attempt = 0;
    this.open = true;
    this.missedPongs = 0;
    this.options.onStatus('open');
    this.heartbeat = this.timers.setInterval(() => this.beat(), HEARTBEAT_MS);
    if (this.resumeMatchId) {
      this.send('match.resume', {}, { matchId: this.resumeMatchId });
    }
  }

  /** Sends a ping; after too many unanswered pings, drops the half-open socket to reconnect. */
  private beat(): void {
    if (this.missedPongs >= MAX_MISSED_PONGS) {
      this.socket?.close();
      return;
    }
    this.missedPongs += 1;
    this.send('ping', {});
  }

  private received(data: unknown): void {
    if (typeof data !== 'string') {
      return;
    }
    try {
      const envelope = JSON.parse(data) as Envelope;
      this.missedPongs = 0; // any message proves the connection is alive
      if (envelope.type !== 'pong') {
        this.options.onMessage(envelope);
      }
    } catch {
      // ignore malformed frames; the server only sends JSON
    }
  }

  private dropped(socket: SocketLike): void {
    if (socket !== this.socket) {
      return; // an old socket closing after a reconnect
    }
    this.socket = null;
    this.open = false;
    this.stopTimers();
    if (!this.closedByUser) {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    this.options.onStatus('reconnecting');
    const delay = backoffDelay(this.attempt, this.random);
    this.attempt += 1;
    this.reconnectTimer = this.timers.setTimeout(() => {
      this.connect();
    }, delay);
  }

  private stopTimers(): void {
    if (this.heartbeat !== null) {
      this.timers.clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
    if (this.reconnectTimer !== null) {
      this.timers.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}
