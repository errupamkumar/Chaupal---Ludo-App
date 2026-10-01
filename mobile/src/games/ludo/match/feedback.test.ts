import { hapticFor } from './feedback';

describe('haptic feedback for big moments', () => {
  it('vibrates longest for the end of the game, then captures, then reaching home', () => {
    expect(hapticFor([{ type: 'gameOver', ranking: [0, 1] }])).toBe(180);
    expect(hapticFor([{ type: 'captured', player: 1, token: 0, by: 0 }])).toBe(90);
    expect(hapticFor([{ type: 'reachedHome', player: 0, token: 0 }])).toBe(50);
    expect(hapticFor([{ type: 'rolled', player: 0, value: 3 }])).toBeNull();
  });
});
