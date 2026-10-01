import type { Envelope } from '../../core/network/matchSocket';
import {
  canRoll,
  connectionChanged,
  initialOnline,
  myMovableTokens,
  myTurn,
  onlineFailed,
  onlineLeft,
  onlineReducer,
  onlineStarted,
  serverMessageReceived,
  type OnlineState,
} from './onlineSlice';

const envelope = (type: string, payload: unknown): Envelope => ({ type, version: 1, payload });

const publicState = {
  config: {},
  seats: [0, 2],
  tokens: [
    [-1, -1],
    [-1, -1],
  ],
  current: 0,
  phase: 'roll',
  dice: null,
  sixesInRow: 0,
  finished: [],
};

function reduce(...actions: Parameters<typeof onlineReducer>[1][]): OnlineState {
  return actions.reduce(onlineReducer, initialOnline);
}

describe('FR-07 online match state', () => {
  it('waits in the room after creating it, then plays once the match starts', () => {
    const waiting = reduce(
      onlineStarted(),
      serverMessageReceived(
        envelope('room.created', {
          matchId: 'm1',
          code: '123456',
          you: 0,
          seq: 0,
          players: 1,
          capacity: 2,
        }),
      ),
    );
    expect(waiting).toMatchObject({ phase: 'waiting', code: '123456', matchId: 'm1', you: 0 });
    expect(myTurn(waiting)).toBe(false);

    const playing = onlineReducer(
      waiting,
      serverMessageReceived(
        envelope('match.update', {
          matchId: 'm1',
          you: 0,
          seq: 1,
          players: 2,
          capacity: 2,
          state: publicState,
          events: [],
          legal: [{ type: 'roll' }],
          over: false,
        }),
      ),
    );
    expect(playing).toMatchObject({ phase: 'playing', seq: 1, code: '123456' });
    expect(myTurn(playing)).toBe(true);
    expect(canRoll(playing)).toBe(true);
    expect(myMovableTokens(playing)).toEqual([]);
  });

  it('offers the tokens the server allows and ends when the server says so', () => {
    const moving = reduce(
      onlineStarted({ joinCode: 'J' }),
      serverMessageReceived(
        envelope('match.update', {
          matchId: 'm1',
          code: 'J',
          you: 1,
          seq: 5,
          players: 2,
          capacity: 2,
          state: publicState,
          legal: [
            { type: 'move', token: 0 },
            { type: 'move', token: 1 },
          ],
        }),
      ),
    );
    expect(myMovableTokens(moving)).toEqual([0, 1]);
    expect(canRoll(moving)).toBe(false);

    const over = onlineReducer(
      moving,
      serverMessageReceived(
        envelope('match.update', {
          matchId: 'm1',
          code: 'J',
          you: 1,
          seq: 9,
          players: 2,
          capacity: 2,
          state: publicState,
          events: [{ type: 'gameOver', ranking: [1, 0] }],
          legal: [],
          over: true,
        }),
      ),
    );
    expect(over.phase).toBe('over');
    expect(over.lastEvents).toEqual([{ type: 'gameOver', ranking: [1, 0] }]);
  });

  it('records server errors, connection changes and failures, and resets on leave', () => {
    const errored = reduce(
      connectionChanged('open'),
      onlineStarted(),
      serverMessageReceived(envelope('error', { code: 'ROOM_NOT_FOUND' })),
    );
    expect(errored).toMatchObject({ connection: 'open', error: 'ROOM_NOT_FOUND' });
    expect(onlineReducer(errored, serverMessageReceived(envelope('error', {}))).error).toBe(
      'UNKNOWN',
    );
    expect(onlineReducer(errored, serverMessageReceived(envelope('other', {})))).toBe(errored);

    const failed = onlineReducer(onlineReducer(errored, onlineStarted()), onlineFailed('OFFLINE'));
    expect(failed).toMatchObject({ phase: 'idle', error: 'OFFLINE' });
    expect(onlineReducer(failed, onlineLeft())).toEqual(initialOnline);
  });

  it('ignores updates from another match, older updates, and updates when not playing online', () => {
    const update = (matchId: string, seq: number) =>
      serverMessageReceived(
        envelope('match.update', {
          matchId,
          code: 'J',
          you: 0,
          seq,
          players: 2,
          capacity: 2,
          state: publicState,
          legal: [{ type: 'roll' }],
        }),
      );
    expect(reduce(update('m1', 1))).toEqual(initialOnline);

    const playing = reduce(onlineStarted({ joinCode: 'J' }), update('m1', 5));
    expect(onlineReducer(playing, update('m-old', 9))).toBe(playing);
    expect(onlineReducer(playing, update('m1', 4))).toBe(playing);
    expect(onlineReducer(playing, update('m1', 5)).seq).toBe(5); // resume re-sends the same seq
  });

  it('keeps quiet about errors that only mean the move came a moment late', () => {
    const playing = reduce(onlineStarted());
    expect(
      onlineReducer(playing, serverMessageReceived(envelope('error', { code: 'STALE_SEQ' }))),
    ).toBe(playing);
    expect(
      onlineReducer(playing, serverMessageReceived(envelope('error', { code: 'RATE_LIMITED' }))),
    ).toBe(playing);
  });

  it('before a match is ours, accepts only our room.created or the room we asked to join', () => {
    const old = serverMessageReceived(
      envelope('match.update', {
        matchId: 'm-old',
        code: '111111',
        you: 0,
        seq: 9,
        players: 2,
        capacity: 2,
        state: publicState,
      }),
    );
    const creating = reduce(onlineStarted());
    expect(onlineReducer(creating, old)).toBe(creating);

    const joining = reduce(onlineStarted({ joinCode: '222222' }));
    expect(onlineReducer(joining, old)).toBe(joining);
    const ours = onlineReducer(
      joining,
      serverMessageReceived(
        envelope('match.update', {
          matchId: 'm2',
          code: '222222',
          you: 1,
          seq: 1,
          players: 2,
          capacity: 2,
          state: publicState,
        }),
      ),
    );
    expect(ours.matchId).toBe('m2');
  });

  it('ignores errors about a different match', () => {
    const playing = reduce(
      onlineStarted(),
      serverMessageReceived(
        envelope('room.created', {
          matchId: 'm1',
          code: '1',
          you: 0,
          seq: 0,
          players: 1,
          capacity: 2,
        }),
      ),
    );
    const foreign = {
      type: 'error',
      version: 1,
      matchId: 'm-other',
      payload: { code: 'ROOM_EXPIRED' },
    };
    expect(onlineReducer(playing, serverMessageReceived(foreign))).toBe(playing);
    const ours = { type: 'error', version: 1, matchId: 'm1', payload: { code: 'ROOM_EXPIRED' } };
    expect(onlineReducer(playing, serverMessageReceived(ours)).error).toBe('ROOM_EXPIRED');
  });
});
