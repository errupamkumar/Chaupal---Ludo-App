import {
  animationMs,
  cellSquare,
  centerOf,
  snakeCurve,
  snakesCorner,
  spread,
  squareCell,
  walkOf,
} from './geometry';

describe('FR-05 Snakes & Ladders board layout', () => {
  it('numbers squares boustrophedon from the bottom-left', () => {
    expect(squareCell(1)).toEqual({ x: 0, y: 9 });
    expect(squareCell(10)).toEqual({ x: 9, y: 9 });
    expect(squareCell(11)).toEqual({ x: 9, y: 8 });
    expect(squareCell(20)).toEqual({ x: 0, y: 8 });
    expect(squareCell(100)).toEqual({ x: 0, y: 0 });
    expect(squareCell(91)).toEqual({ x: 9, y: 0 });
  });

  it('maps every cell back to its square', () => {
    for (let square = 1; square <= 100; square++) {
      expect(cellSquare(squareCell(square))).toBe(square);
    }
  });

  it('clamps squares outside the board', () => {
    expect(squareCell(0)).toEqual(squareCell(1));
    expect(squareCell(120)).toEqual(squareCell(100));
  });

  it('walks every square of a move, then jumps along a ladder or snake', () => {
    const events = [
      { type: 'rolled' as const, player: 0, value: 4 },
      { type: 'moved' as const, player: 0, from: 0, to: 4 },
      { type: 'climbed' as const, player: 0, from: 4, to: 14 },
      { type: 'turnChanged' as const, player: 1 },
    ];
    expect(walkOf(events, 0)).toEqual([1, 2, 3, 4, 14]);
    expect(walkOf(events, 1)).toEqual([]);
    expect(animationMs(events, 100, 600)).toBe(1000);
  });

  it('draws snakes from head to tail with an S-bend', () => {
    const [head, c1, c2, tail] = snakeCurve({ from: 16, to: 6 }, 10);
    expect(head).toEqual(centerOf(16, 10));
    expect(tail).toEqual(centerOf(6, 10));
    // The two control points bend to opposite sides of the straight line.
    const side = (p: { x: number; y: number }) =>
      (tail.x - head.x) * (p.y - head.y) - (tail.y - head.y) * (p.x - head.x);
    expect(Math.sign(side(c1))).toBe(-Math.sign(side(c2)));
  });

  it('spreads tokens that share a square', () => {
    expect(spread(0, 1, 10)).toEqual({ x: 0, y: 0 });
    const spots = [0, 1, 2, 3].map(i => spread(i, 4, 10));
    expect(new Set(spots.map(p => `${p.x},${p.y}`)).size).toBe(4);
  });

  it('seats the viewer at the bottom-left dock and the others round the table in turn order', () => {
    expect([0, 1, 2, 3].map(p => snakesCorner(p, 0, 4))).toEqual([3, 0, 1, 2]);
    expect([0, 1, 2].map(p => snakesCorner(p, 0, 3))).toEqual([3, 0, 1]);
    // Two players sit across from each other.
    expect([0, 1].map(p => snakesCorner(p, 0, 2))).toEqual([3, 1]);
    // Online, the viewer may be any seat: they still sit bottom-left.
    expect([0, 1, 2, 3].map(p => snakesCorner(p, 2, 4))).toEqual([1, 2, 3, 0]);
    expect([0, 1].map(p => snakesCorner(p, 1, 2))).toEqual([1, 3]);
  });
});
