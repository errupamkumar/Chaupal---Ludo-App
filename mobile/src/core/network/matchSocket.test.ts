import {
  BACKOFF_MAX_MS,
  HEARTBEAT_MS,
  MatchSocket,
  backoffDelay,
  type ConnectionStatus,
  type Envelope,
  type SocketLike,
  type Timers,
} from './matchSocket';

class FakeSocket implements SocketLike {
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readonly sent: Envelope[] = [];
  closed = false;
  constructor(readonly url: string, readonly token: string) {}
  send(data: string) {
    this.sent.push(JSON.parse(data) as Envelope);
  }
  close() {
    this.closed = true;
  }
  receive(message: unknown) {
    this.onmessage?.({ data: typeof message === 'string' ? message : JSON.stringify(message) });
  }
}

/** Manually driven timers. */
class FakeTimers implements Timers {
  timeouts: Array<{ fn: () => void; ms: number }> = [];
  intervals: Array<{ fn: () => void; ms: number; cleared: boolean }> = [];
  setTimeout(fn: () => void, ms: number) {
    this.timeouts.push({ fn, ms });
    return this.timeouts.length - 1;
  }
  clearTimeout() {}
  setInterval(fn: () => void, ms: number) {
    this.intervals.push({ fn, ms, cleared: false });
    return this.intervals.length - 1;
  }
  clearInterval(handle: unknown) {
    const interval = this.intervals[handle as number];
    if (interval) {
      interval.cleared = true;
    }
  }
}

function setup() {
  const sockets: FakeSocket[] = [];
  const statuses: ConnectionStatus[] = [];
  const messages: Envelope[] = [];
  const timers = new FakeTimers();
  const client = new MatchSocket({
    url: 'ws://rt/ws/v1',
    getAccessToken: async () => 'token-1',
    factory: (url, token) => {
      const socket = new FakeSocket(url, token);
      sockets.push(socket);
      return socket;
    },
    onMessage: m => messages.push(m),
    onStatus: s => statuses.push(s),
    timers,
    random: () => 1,
  });
  return { client, sockets, statuses, messages, timers };
}

describe('FR-08 match socket', () => {
  it('connects with the access token and reports status changes', async () => {
    const { client, sockets, statuses } = setup();
    await client.connect();
    expect(sockets[0]).toMatchObject({ url: 'ws://rt/ws/v1', token: 'token-1' });
    sockets[0]!.onopen?.();
    expect(statuses).toEqual(['connecting', 'open']);
  });

  it('sends versioned envelopes and heartbeats, and hides pongs', async () => {
    const { client, sockets, messages, timers } = setup();
    expect(client.send('ping', {})).toBe(false); // not connected yet
    await client.connect();
    sockets[0]!.onopen?.();
    client.send('match.move', { move: { type: 'roll' } }, { matchId: 'm1', seq: 4 });
    expect(sockets[0]!.sent[0]).toEqual({
      type: 'match.move',
      version: 1,
      matchId: 'm1',
      seq: 4,
      payload: { move: { type: 'roll' } },
    });

    expect(timers.intervals[0]!.ms).toBe(HEARTBEAT_MS);
    timers.intervals[0]!.fn();
    expect(sockets[0]!.sent[1]?.type).toBe('ping');

    sockets[0]!.receive({ type: 'pong', version: 1, payload: {} });
    sockets[0]!.receive('not json');
    sockets[0]!.onmessage?.({ data: 42 });
    sockets[0]!.receive({ type: 'match.update', version: 1, payload: { seq: 1 } });
    expect(messages.map(m => m.type)).toEqual(['match.update']);
  });

  it('reconnects with backoff after a drop and resumes the followed match', async () => {
    const { client, sockets, statuses, timers } = setup();
    client.followMatch('match-7');
    await client.connect();
    sockets[0]!.onopen?.();
    sockets[0]!.onclose?.();

    expect(statuses).toContain('reconnecting');
    expect(timers.intervals[0]!.cleared).toBe(true);
    expect(timers.timeouts[0]!.ms).toBe(500);
    timers.timeouts[0]!.fn();
    await Promise.resolve();
    await Promise.resolve();
    sockets[1]!.onopen?.();
    expect(sockets[1]!.sent[0]).toMatchObject({ type: 'match.resume', matchId: 'match-7' });
  });

  it('ignores close events from an old socket', async () => {
    const { client, sockets, timers } = setup();
    await client.connect();
    sockets[0]!.onopen?.();
    sockets[0]!.onclose?.();
    timers.timeouts[0]!.fn();
    await Promise.resolve();
    await Promise.resolve();
    sockets[0]!.onclose?.(); // stale
    expect(timers.timeouts).toHaveLength(1);
  });

  it('retries when the token cannot be obtained', async () => {
    const timers = new FakeTimers();
    const client = new MatchSocket({
      url: 'ws://x',
      getAccessToken: async () => {
        throw new Error('offline');
      },
      factory: () => {
        throw new Error('should not connect');
      },
      onMessage: () => undefined,
      onStatus: () => undefined,
      timers,
      random: () => 0,
    });
    await client.connect();
    expect(timers.timeouts[0]!.ms).toBe(250);
  });

  it('does not reconnect after the user closes it', async () => {
    const { client, sockets, statuses, timers } = setup();
    await client.connect();
    sockets[0]!.onopen?.();
    client.close();
    sockets[0]!.onclose?.();
    expect(sockets[0]!.closed).toBe(true);
    expect(statuses.at(-1)).toBe('closed');
    expect(timers.timeouts).toHaveLength(0);
  });

  it('grows the backoff exponentially up to the cap', () => {
    expect([0, 1, 2, 3, 4, 10].map(a => backoffDelay(a, () => 1))).toEqual([
      500,
      1000,
      2000,
      4000,
      8000,
      BACKOFF_MAX_MS,
    ]);
    expect(backoffDelay(3, () => 0)).toBe(2000);
  });

  it('drops a half-open connection after missed pongs, then reconnects', async () => {
    const { client, sockets, timers } = setup();
    await client.connect();
    sockets[0]!.onopen?.();
    const beat = timers.intervals[0]!.fn;
    beat(); // ping 1
    beat(); // ping 2
    expect(sockets[0]!.closed).toBe(false);
    beat(); // no pong for two beats: close
    expect(sockets[0]!.closed).toBe(true);

    sockets[0]!.onclose?.();
    expect(timers.timeouts).toHaveLength(1); // reconnect scheduled
  });

  it('counts any message as proof of life', async () => {
    const { client, sockets, timers } = setup();
    await client.connect();
    sockets[0]!.onopen?.();
    const beat = timers.intervals[0]!.fn;
    beat();
    beat();
    sockets[0]!.receive({ type: 'pong', version: 1, payload: {} });
    beat();
    expect(sockets[0]!.closed).toBe(false);
  });

  it('does not send before the connection is open', async () => {
    const { client, sockets } = setup();
    await client.connect();
    expect(client.send('ping', {})).toBe(false);
    expect(sockets[0]!.sent).toHaveLength(0);
  });
});
