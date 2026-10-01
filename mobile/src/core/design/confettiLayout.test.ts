import { confettiPieces } from './confettiLayout';

describe('confettiPieces', () => {
  it('is the same for the same seed and stays on screen', () => {
    const a = confettiPieces(36, 360);
    expect(confettiPieces(36, 360)).toEqual(a);
    expect(a).toHaveLength(36);
    for (const piece of a) {
      expect(piece.x).toBeGreaterThanOrEqual(0);
      expect(piece.x).toBeLessThanOrEqual(352);
      expect(piece.duration).toBeGreaterThanOrEqual(2200);
      expect(piece.delay).toBeLessThanOrEqual(700);
    }
  });

  it('spreads pieces across the whole width', () => {
    const xs = confettiPieces(36, 360).map(p => p.x);
    expect(Math.min(...xs)).toBeLessThan(40);
    expect(Math.max(...xs)).toBeGreaterThan(320);
  });

  it('differs with the seed and copes with a zero seed', () => {
    expect(confettiPieces(10, 360, 1)).not.toEqual(confettiPieces(10, 360, 2));
    expect(confettiPieces(10, 360, 0)).toHaveLength(10);
  });
});
