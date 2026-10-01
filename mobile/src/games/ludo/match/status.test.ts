import { createHash } from 'crypto';
import { initialState } from '../engine/ludo';
import { QUICK_CONFIG } from './presets';
import { eventMessage, shownDice, turnMessage } from './status';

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
    expect(eventMessage([{ type: 'noMove', player: 0 }])).toEqual({ key: 'ludo.noMove' });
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

  it('shows the pending dice value, else the last roll', () => {
    expect(shownDice({ ...game, dice: 4 }, [])).toBe(4);
    expect(
      shownDice(game, [
        { type: 'rolled', player: 0, value: 2 },
        { type: 'noMove', player: 0 },
      ]),
    ).toBe(2);
    expect(shownDice(game, [])).toBeNull();
  });
});
