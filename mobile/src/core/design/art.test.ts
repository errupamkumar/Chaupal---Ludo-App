import { EMBLEM_WIDTH, GEMS, sunRays, WORDMARK_PATH } from './emblemArt';
import { ovalRect, pawnGradients } from './gotiArt';
import { colors } from './tokens';

describe('Chaupal emblem art', () => {
  it('fans thirteen sun rays above the dome, strong and faint in turn', () => {
    const rays = sunRays();
    expect(rays).toHaveLength(13);
    expect(rays.map(r => r.opacity)).toEqual(rays.map((_, i) => (i % 2 ? 0.35 : 0.7)));
    for (const ray of rays) {
      const [x1, y1, x2, y2] = ray.path.slice(1).split(/[ L]/).map(Number);
      // Every ray points up and away from the dome's centre (150, 64).
      expect(y2).toBeLessThan(y1 as number);
      expect(Math.hypot((x2 as number) - 150, (y2 as number) - 64)).toBeCloseTo(92, 0);
      expect(x1).toBeGreaterThan(0);
      expect(x2).toBeLessThan(EMBLEM_WIDTH);
    }
  });

  it('has the outlined wordmark and one gem per seat colour', () => {
    expect(WORDMARK_PATH.startsWith('M')).toBe(true);
    expect(WORDMARK_PATH.split('Z').length).toBeGreaterThan(5);
    expect(GEMS.map(g => g.color)).toEqual([
      colors.seat.red,
      colors.seat.green,
      colors.seat.yellow,
      colors.seat.blue,
    ]);
  });
});

describe('Goti art', () => {
  it('shades each pawn with its own seat colour', () => {
    for (const seat of ['red', 'green', 'yellow', 'blue'] as const) {
      const { body, head } = pawnGradients(seat);
      expect(body.colors).toEqual([
        colors.seatDeep[seat],
        colors.seatLight[seat],
        colors.seat[seat],
        colors.seatDeep[seat],
      ]);
      expect(head.colors[1]).toBe(colors.seat[seat]);
    }
  });

  it('turns an ellipse into the rect Skia draws it in', () => {
    expect(ovalRect([0, -3, 8.2, 2.9])).toEqual({ x: -8.2, y: -5.9, width: 16.4, height: 5.8 });
  });
});
