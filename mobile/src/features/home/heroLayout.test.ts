import { BAR_HEIGHT, heroHeight, heroLayout } from './heroLayout';

describe('Home hero layout', () => {
  it('takes about 40% of the screen, within limits', () => {
    expect(heroHeight(731)).toBe(289);
    expect(heroHeight(500)).toBe(236);
    expect(heroHeight(1200)).toBe(300);
  });

  it.each([
    [411, 289],
    [360, 253],
    [320, 236],
  ])('keeps the profile pill clear of the emblem on a %i dp wide phone', (width, height) => {
    const layout = heroLayout(width, height);
    const domeLeft = width / 2 - layout.emblem.width * (48 / 300);
    expect(12 + layout.pillMax).toBeLessThan(domeLeft);
    // Room for the 40 dp face and a short name even on the narrowest phones.
    expect(layout.pillMax).toBeGreaterThanOrEqual(110);
    // The emblem starts below the top of the bar and ends inside the hero.
    expect(layout.emblem.top).toBeGreaterThan(layout.barTop);
    expect(layout.emblem.top + layout.emblem.height).toBeLessThan(height);
    expect(layout.barTop + BAR_HEIGHT).toBeLessThan(height / 2);
  });

  it('draws the nearer pawns last and keeps them on screen', () => {
    const { pawns } = heroLayout(411, 289);
    expect(pawns.map(p => p.seat)).toEqual(['red', 'green', 'blue', 'yellow']);
    for (const pawn of pawns) {
      expect(pawn.x - pawn.width / 2).toBeGreaterThanOrEqual(0);
      expect(pawn.x + pawn.width / 2).toBeLessThanOrEqual(411);
      expect(pawn.y).toBeLessThan(289);
    }
    const [red, , blue] = pawns;
    expect(blue?.y ?? 0).toBeGreaterThan(red?.y ?? 0);
  });
});
