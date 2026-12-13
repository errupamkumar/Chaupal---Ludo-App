import { BAR_HEIGHT, FINIAL_DEPTH, FINIAL_HALF, heroHeight, heroLayout } from './heroLayout';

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
    const emblem = layout.emblem;
    // Beside the bar there is only the narrow finial; the wide dome starts below the bar.
    expect(emblem.top + emblem.width * FINIAL_DEPTH).toBeGreaterThanOrEqual(
      layout.barTop + BAR_HEIGHT - 0.5,
    );
    expect(12 + layout.pillMax).toBeLessThan(width / 2 - emblem.width * FINIAL_HALF);
    // Room for the 40 dp face and the name; on narrow phones "4 wins to Lv 2" takes two lines.
    expect(layout.pillMax).toBeGreaterThanOrEqual(width >= 400 ? 170 : 130);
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
