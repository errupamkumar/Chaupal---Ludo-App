import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import type { LudoConfig } from '../engine/types';
import { CENTER, TRACK, cellFor, homeColumn, hopPath, yardSpot } from './geometry';

const presets = readSpecJson<Record<string, LudoConfig>>('ludo', 'presets.json');
const key = (c: { x: number; y: number }) => `${c.x},${c.y}`;
const adjacent = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

describe('FR-03 Ludo board geometry', () => {
  it('has 52 distinct track cells inside the 15x15 board', () => {
    expect(TRACK).toHaveLength(52);
    expect(new Set(TRACK.map(key)).size).toBe(52);
    for (const c of TRACK) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThanOrEqual(14);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeLessThanOrEqual(14);
    }
  });

  it('moves to a neighbouring cell each step; only the 4 inner corners are diagonal', () => {
    let diagonals = 0;
    TRACK.forEach((cell, i) => {
      const next = TRACK[(i + 1) % 52]!;
      const dx = Math.abs(cell.x - next.x);
      const dy = Math.abs(cell.y - next.y);
      expect(Math.max(dx, dy)).toBe(1);
      if (dx === 1 && dy === 1) {
        diagonals++;
      }
    });
    expect(diagonals).toBe(4);
  });

  it('places the four start squares and four stars of the classic board', () => {
    expect([0, 13, 26, 39].map(g => key(TRACK[g]!))).toEqual(['1,6', '8,1', '13,8', '6,13']);
    expect([8, 21, 34, 47].map(g => key(TRACK[g]!))).toEqual(['6,2', '12,6', '8,12', '2,8']);
    expect(presets.classic!.safeSquares).toEqual([0, 8, 13, 21, 26, 34, 39, 47]);
  });

  it.each([0, 1, 2, 3])(
    'leads seat %i from its last track square into its own home column',
    seat => {
      const last = cellFor(seat, 50, 0);
      const column = homeColumn(seat);
      expect(column).toHaveLength(5);
      expect(adjacent(last, column[0]!)).toBe(true);
      for (let p = 51; p <= 55; p++) {
        expect(cellFor(seat, p, 0)).toEqual(column[p - 51]);
      }
      // The home triangle fills the centre 3x3 block, so the last lane cell touches its edge.
      const end = column[4]!;
      expect(Math.abs(end.x - CENTER.x) + Math.abs(end.y - CENTER.y)).toBe(2);
      expect(cellFor(seat, 56, 0)).toEqual(CENTER);
    },
  );

  it('keeps home columns off the shared track', () => {
    const track = new Set(TRACK.map(key));
    for (const seat of [0, 1, 2, 3]) {
      for (const cell of homeColumn(seat)) {
        expect(track.has(key(cell))).toBe(false);
      }
    }
  });

  it('puts yard tokens inside their own yard quadrant', () => {
    expect(cellFor(0, -1, 0)).toEqual(yardSpot(0, 0));
    expect(yardSpot(2, 3)).toEqual({ x: 12.5, y: 12.5 });
    expect(yardSpot(1, 9)).toEqual({ x: 11.5, y: 2.5 });
  });

  it('lists every square a token hops over, and glides straight in or out of the yard', () => {
    expect(hopPath(0, 0, 3, 0)).toEqual([TRACK[1], TRACK[2], TRACK[3]]);
    expect(hopPath(0, 49, 52, 0)).toEqual([TRACK[49 + 1], homeColumn(0)[0], homeColumn(0)[1]]);
    expect(hopPath(2, -1, 0, 1)).toEqual([TRACK[26]]);
    expect(hopPath(2, 30, -1, 1)).toEqual([yardSpot(2, 1)]);
    expect(hopPath(1, 5, 5, 0)).toEqual([]);
  });
});
