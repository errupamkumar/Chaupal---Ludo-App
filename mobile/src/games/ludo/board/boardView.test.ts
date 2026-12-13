import { HOME, YARD } from '../engine/types';
import { boardRotation, cornerOf, hopCentres, placePawns, tokenCentre, turn } from './boardView';
import { YARD_ORIGINS } from './geometry';

describe('board as the player sees it', () => {
  it("puts the viewer's home bottom-left and keeps the others in seat order around the board", () => {
    expect([0, 1, 2, 3].map(seat => cornerOf(seat, 0))).toEqual([3, 0, 1, 2]);
    expect([0, 1, 2, 3].map(seat => cornerOf(seat, 2))).toEqual([1, 2, 3, 0]);
    // Without a viewer the board is not turned.
    expect([0, 1, 2, 3].map(seat => cornerOf(seat, undefined))).toEqual([0, 1, 2, 3]);
  });

  it("turns every seat's home to the bottom-left when that seat is the viewer", () => {
    for (const seat of [0, 1, 2, 3]) {
      const origin = YARD_ORIGINS[seat] ?? { x: 0, y: 0 };
      const centre = turn({ x: origin.x + 3, y: origin.y + 3 }, boardRotation(seat));
      expect(centre.x).toBeCloseTo(3);
      expect(centre.y).toBeCloseTo(12);
    }
  });

  it('draws tokens on the turned board, but waiting tokens upright in their corner', () => {
    // Red's start square (left arm) lands on the bottom arm when red is the viewer.
    const start = tokenCentre(0, 0, 0, 0);
    expect(start.x).toBeCloseTo(6.5);
    expect(start.y).toBeCloseTo(13.5);
    // Waiting tokens sit on the spots of the bottom-left home, in reading order.
    expect(tokenCentre(0, YARD, 0, 0)).toEqual({ x: 2, y: 10.75 });
    expect(tokenCentre(0, YARD, 3, 0)).toEqual({ x: 4, y: 12.75 });
    // Green (the next seat) waits top-left.
    expect(tokenCentre(1, YARD, 0, 0)).toEqual({ x: 2, y: 1.75 });
  });

  it('hops square by square and ends where the token is drawn', () => {
    const steps = hopCentres(0, 0, 4, 0, 0);
    expect(steps).toHaveLength(4);
    const last = steps[steps.length - 1];
    const end = tokenCentre(0, 4, 0, 0);
    expect(last?.x).toBeCloseTo(end.x);
    expect(last?.y).toBeCloseTo(end.y);
    // Leaving or returning home is a single jump to the spot.
    expect(hopCentres(0, 10, YARD, 2, 0)).toEqual([tokenCentre(0, YARD, 2, 0)]);
    expect(hopCentres(0, 3, 3, 0, 0)).toEqual([]);
  });

  it('spreads and shrinks tokens that share a square, and draws lower pawns last', () => {
    const tokens = [
      [5, 5, YARD, HOME],
      [YARD, YARD, YARD, HOME],
    ];
    const placed = placePawns(tokens, [0, 2], 0);
    expect(placed).toHaveLength(8);
    const pair = placed.filter(p => p.player === 0 && p.position === 5);
    expect(pair).toHaveLength(2);
    expect(pair.every(p => p.scale < 1)).toBe(true);
    expect(pair[0]?.y).toBeCloseTo(pair[1]?.y ?? 0);
    expect(Math.abs((pair[0]?.x ?? 0) - (pair[1]?.x ?? 0))).toBeGreaterThan(0.2);
    // A token alone keeps its full size.
    expect(placed.find(p => p.player === 1 && p.token === 0)?.scale).toBe(1);
    // Sorted top to bottom.
    const ys = placed.map(p => p.y);
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
  });
});
