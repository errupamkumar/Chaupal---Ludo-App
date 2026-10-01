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
      serverMessageReceived(
        envelope('match.update', {
          matchId: 'm1',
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
});
