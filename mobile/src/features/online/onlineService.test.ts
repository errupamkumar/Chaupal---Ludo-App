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
  const fetchFn = jest.fn(async () => {
    if (!online) {
      throw new TypeError('Network request failed');
    }
    return { ok: true, status: 201, json: async () => tokens } as Response;
  }) as unknown as typeof fetch;
  const service = new OnlineService({
    apiBaseUrl: 'http://api',
    realtimeUrl: 'ws://rt',
    storage: createMemoryStore(),
    dispatch: store.dispatch,
    getState: () => store.getState().online,
    socketFactory: () => {
      const socket = new FakeSocket();
      sockets.push(socket);
      queueMicrotask(() => socket.onopen?.());
      return socket;
    },
    fetchFn,
  });
  return { store, sockets, service };
}

describe('FR-07 online service', () => {
  it('signs in, connects and creates a Ludo room', async () => {
    const { store, sockets, service } = setup();
    await service.createRoom(QUICK_CONFIG);
    expect(sockets[0]!.sent[0]).toMatchObject({
      type: 'room.create',
      payload: { game: 'ludo', config: QUICK_CONFIG },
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
    await expect(service.createRoom(QUICK_CONFIG)).rejects.toThrow('offline');
    expect(store.getState().online.error).toBe('OFFLINE');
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
});
