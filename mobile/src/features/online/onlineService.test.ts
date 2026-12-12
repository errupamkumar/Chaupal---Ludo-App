import { configureStore } from '@reduxjs/toolkit';
import { createMemoryStore } from '../../core/storage/kvStore';
import type { SocketLike } from '../../core/network/matchSocket';
import { QUICK_CONFIG } from '../../games/ludo/match/presets';
import { OnlineService } from './onlineService';
import { onlineReducer } from './onlineSlice';

class FakeSocket implements SocketLike {
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  sent: Array<Record<string, unknown>> = [];
  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close() {
    this.onclose?.();
  }
}

const tokens = { playerId: 'p', accessToken: 'a', refreshToken: 'r', expiresIn: 900 };

function setup(online = true) {
  const store = configureStore({ reducer: { online: onlineReducer } });
  const sockets: FakeSocket[] = [];
  const urls: string[] = [];
  const server = { apiBaseUrl: 'http://api', realtimeUrl: 'ws://rt' };
  const fetchFn = jest.fn(async () => {
    if (!online) {
      throw new TypeError('Network request failed');
    }
    return { ok: true, status: 201, json: async () => tokens } as Response;
  }) as unknown as typeof fetch;
  const storage = createMemoryStore();
  const service = new OnlineService({
    endpoints: () => server,
    storage,
    dispatch: store.dispatch,
    getState: () => store.getState().online,
    socketFactory: url => {
      urls.push(url);
      const socket = new FakeSocket();
      sockets.push(socket);
      queueMicrotask(() => socket.onopen?.());
      return socket;
    },
    fetchFn,
  });
  return { store, sockets, service, server, urls, storage, fetchFn };
}

describe('FR-07 online service', () => {
  it('signs in, connects and creates a Ludo room', async () => {
    const { store, sockets, service } = setup();
    await service.createRoom('ludo', QUICK_CONFIG, { name: 'Asha', avatar: '🧕' });
    expect(sockets[0]!.sent[0]).toMatchObject({
      type: 'room.create',
      payload: { game: 'ludo', config: QUICK_CONFIG, profile: { name: 'Asha', avatar: '🧕' } },
    });
    expect(store.getState().online.phase).toBe('connecting');

    sockets[0]!.onmessage?.({
      data: JSON.stringify({
        type: 'room.created',
        version: 1,
        payload: { matchId: 'm1', code: '424242', you: 0, seq: 0, players: 1, capacity: 2 },
      }),
    });
    expect(store.getState().online).toMatchObject({ phase: 'waiting', code: '424242' });
  });

  it('joins by code and sends moves with the last seen seq', async () => {
    const { store, sockets, service } = setup();
    await service.joinRoom('424242');
    expect(sockets[0]!.sent[0]).toMatchObject({ type: 'room.join', payload: { code: '424242' } });

    service.move({ type: 'roll' }); // no match yet: nothing is sent
    expect(sockets[0]!.sent).toHaveLength(1);

    sockets[0]!.onmessage?.({
      data: JSON.stringify({
        type: 'match.update',
        version: 1,
        payload: {
          matchId: 'm1',
          code: '424242',
          you: 1,
          seq: 3,
          players: 2,
          capacity: 2,
          legal: [],
        },
      }),
    });
    service.move({ type: 'roll' });
    expect(sockets[0]!.sent[1]).toMatchObject({
      type: 'match.move',
      matchId: 'm1',
      seq: 3,
      payload: { move: { type: 'roll' } },
    });

    service.leave();
    expect(store.getState().online.phase).toBe('idle');
  });

  it('reports OFFLINE when the server cannot be reached', async () => {
    const { store, service } = setup(false);
    await service.createRoom('ludo', QUICK_CONFIG);
    expect(store.getState().online.error).toBe('OFFLINE');
    expect(store.getState().online.phase).toBe('idle');
  });

  it('sends one move per update, leaves with room.leave, and stops resuming finished matches', async () => {
    const { store, sockets, service } = setup();
    await service.joinRoom('424242');
    const update = (seq: number, over: boolean) =>
      sockets[0]!.onmessage?.({
        data: JSON.stringify({
          type: 'match.update',
          version: 1,
          payload: {
            matchId: 'm1',
            code: '424242',
            you: 1,
            seq,
            players: 2,
            capacity: 2,
            legal: [],
            over,
          },
        }),
      });
    update(3, false);
    service.move({ type: 'roll' });
    service.move({ type: 'roll' }); // double tap: same update, not sent again
    expect(sockets[0]!.sent.filter(m => m.type === 'match.move')).toHaveLength(1);

    update(4, false);
    service.move({ type: 'move', token: 0 });
    expect(sockets[0]!.sent.filter(m => m.type === 'match.move')).toHaveLength(2);

    service.leave();
    expect(sockets[0]!.sent.at(-1)).toMatchObject({ type: 'room.leave', matchId: 'm1' });
    expect(store.getState().online.phase).toBe('idle');
  });

  it('connects once even when the player taps twice', async () => {
    const { sockets, service } = setup();
    await Promise.all([service.joinRoom('111111'), service.joinRoom('111111')]);
    expect(sockets).toHaveLength(1);
  });

  it('lets a move be retried after the server refused it', async () => {
    const { sockets, service } = setup();
    await service.joinRoom('424242');
    sockets[0]!.onmessage?.({
      data: JSON.stringify({
        type: 'match.update',
        version: 1,
        payload: {
          matchId: 'm1',
          code: '424242',
          you: 1,
          seq: 3,
          players: 2,
          capacity: 2,
          legal: [],
        },
      }),
    });
    service.move({ type: 'roll' });
    sockets[0]!.onmessage?.({
      data: JSON.stringify({ type: 'error', version: 1, payload: { code: 'RATE_LIMITED' } }),
    });
    service.move({ type: 'roll' });
    expect(sockets[0]!.sent.filter(m => m.type === 'match.move')).toHaveLength(2);
  });

  it('queues for a quick match, shows the wait and accepts the match the server starts', async () => {
    const { store, sockets, service } = setup();
    await service.quickMatch('ludo-quick-2', { name: 'Asha', avatar: '🧕' });
    expect(sockets[0]!.sent[0]).toMatchObject({
      type: 'queue.join',
      payload: { preset: 'ludo-quick-2', profile: { name: 'Asha', avatar: '🧕' } },
    });
    expect(store.getState().online.phase).toBe('queued');
    sockets[0]!.onmessage?.({
      data: JSON.stringify({
        type: 'queue.waiting',
        version: 1,
        payload: { preset: 'ludo-quick-2', waiting: 1, capacity: 2, botFillSeconds: 15 },
      }),
    });
    expect(store.getState().online.queue).toMatchObject({ waiting: 1, capacity: 2 });
    sockets[0]!.onmessage?.({
      data: JSON.stringify({
        type: 'match.update',
        version: 1,
        matchId: 'q1',
        payload: {
          matchId: 'q1',
          code: '',
          game: 'ludo',
          you: 0,
          seq: 1,
          players: 2,
          capacity: 2,
          seats: [
            { name: 'Asha', avatar: '🧕', bot: false, left: false, connected: true },
            { name: 'Raju', avatar: '🤖', bot: true, left: false, connected: true },
          ],
          state: { tokens: [[-1], [-1]], current: 0, phase: 'roll' },
          legal: [{ type: 'roll' }],
        },
      }),
    });
    expect(store.getState().online).toMatchObject({ phase: 'playing', matchId: 'q1', queue: null });
    expect(store.getState().online.seats[1]?.bot).toBe(true);
  });

  it('sends reactions to the table and shows its own at once', async () => {
    const { store, sockets, service } = setup();
    await service.joinRoom('424242');
    service.react('namaste'); // no match yet
    expect(sockets[0]!.sent).toHaveLength(1);
    sockets[0]!.onmessage?.({
      data: JSON.stringify({
        type: 'match.update',
        version: 1,
        payload: { matchId: 'm1', code: '424242', you: 1, seq: 1, players: 2, capacity: 2 },
      }),
    });
    service.react('namaste');
    expect(sockets[0]!.sent.at(-1)).toMatchObject({
      type: 'match.react',
      matchId: 'm1',
      payload: { emote: 'namaste' },
    });
    expect(store.getState().online.reactions).toEqual([{ id: 1, seat: 1, emote: 'namaste' }]);
  });

  it('leaves the queue with queue.leave', async () => {
    const { store, sockets, service } = setup();
    await service.quickMatch('snakes-2');
    service.leave();
    expect(sockets[0]!.sent.at(-1)).toMatchObject({ type: 'queue.leave' });
    expect(store.getState().online.phase).toBe('idle');
  });

  it('uses the new server after the address changes in Settings', async () => {
    const { service, server, urls, storage } = setup();
    await service.joinRoom('111111');
    service.leave();
    server.apiBaseUrl = 'http://192.168.1.5:8080';
    server.realtimeUrl = 'ws://192.168.1.5:8085/ws/v1';
    await service.joinRoom('222222');
    expect(urls).toEqual(['ws://rt', 'ws://192.168.1.5:8085/ws/v1']);
    expect(storage.getString('auth-session:http://192.168.1.5:8080')).toBeDefined();
  });

  it('calls the signed-in REST API with the session token', async () => {
    const { service, fetchFn } = setup();
    await service.wallet();
    const calls = (fetchFn as unknown as jest.Mock).mock.calls;
    const walletCall = calls.find(c => String(c[0]).endsWith('/api/v1/wallet'));
    expect(walletCall?.[1]).toMatchObject({
      method: 'GET',
      headers: { Authorization: 'Bearer a' },
    });
    await service.claimDaily();
    await service.weeklyBoard();
    await service.saveProfile({ name: 'Asha', avatar: '🧕' });
    const paths = calls.map(c => String(c[0]));
    expect(paths).toEqual(
      expect.arrayContaining([
        'http://api/api/v1/rewards/daily',
        'http://api/api/v1/leaderboard/weekly?limit=50',
        'http://api/api/v1/profile',
      ]),
    );
  });
});
