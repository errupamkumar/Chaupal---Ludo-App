import { createHash } from 'crypto';
import { initialState } from '../engine/ludo';
import { QUICK_CONFIG } from './presets';
import { eventMessage, latestRoll, shownDice, turnMessage } from './status';

const game = initialState(QUICK_CONFIG, createHash('sha256').update('s').digest('hex'));
const name = (p: number) => `P${p}`;

describe('FR-06 Ludo turn status messages', () => {
  it('prefers a capture message over others', () => {
    expect(
      eventMessage([
        { type: 'rolled', player: 0, value: 3 },
        { type: 'moved', player: 0, token: 0, from: 2, to: 5 },
        { type: 'captured', player: 1, token: 0, by: 0 },
        { type: 'reachedHome', player: 0, token: 1 },
      ]),
    ).toEqual({ key: 'ludo.captured' });
    // No move: no message; the board highlights the next player's home instead.
    expect(eventMessage([{ type: 'noMove', player: 0 }])).toBeUndefined();
    expect(eventMessage([{ type: 'rolled', player: 0, value: 2 }])).toBeUndefined();
  });

  it('tells the human to roll or to pick a token, and names the bot playing', () => {
    expect(turnMessage(game, ['human', 'bot'], name)).toEqual({ key: 'ludo.yourTurn' });
    expect(turnMessage({ ...game, phase: 'move', dice: 6 }, ['human', 'bot'], name)).toEqual({
      key: 'ludo.pickToken',
    });
    expect(turnMessage({ ...game, current: 1 }, ['human', 'bot'], name)).toEqual({
      key: 'ludo.waiting',
      params: { name: 'P1' },
    });
  });

  it('remembers the latest roll so the dice keeps showing it', () => {
    const first = latestRoll(
      [
        { type: 'rolled', player: 0, value: 2 },
        { type: 'noMove', player: 0 },
      ],
      null,
    );
    expect(first).toEqual({ player: 0, value: 2 });
    expect(latestRoll([{ type: 'turnChanged', player: 1 }], first)).toBe(first);
    expect(shownDice({ dice: 4 }, first)).toBe(4);
    expect(shownDice({ dice: null }, first)).toBe(2);
    expect(shownDice({ dice: null }, null)).toBeNull();
  });
});
