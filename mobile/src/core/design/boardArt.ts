/**
 * The small decorative Ludo board of the redesign (Home hero, Language "game peek", Settings board
 * looks), as plain geometry in board units: 15 × 15 cells of 22 units, so the board is 330 units
 * square, inside a 6-unit frame. Seats sit red top-left, green top-right, yellow bottom-right and
 * blue bottom-left. Not the playing board (games/ludo/board/LudoBoard.tsx).
 */
import type { PawnColor } from './gotiArt';

export const MINI_CELL = 22;
export const MINI_SIZE = 15 * MINI_CELL;
/** Room around the board for the frame and its outline (the art's viewBox starts at −8). */
export const MINI_MARGIN = 8;
export const MINI_VIEW = MINI_SIZE + 2 * MINI_MARGIN;

export interface MiniCell {
  readonly row: number;
  readonly col: number;
  /** A seat's colour for its home column and start square; null for a plain cell. */
  readonly seat: PawnColor | null;
}

export interface MiniHome {
  readonly row: number;
  readonly col: number;
  readonly seat: PawnColor;
}

export const MINI_HOMES: readonly MiniHome[] = [
  { row: 0, col: 0, seat: 'red' },
  { row: 0, col: 9, seat: 'green' },
  { row: 9, col: 9, seat: 'yellow' },
  { row: 9, col: 0, seat: 'blue' },
];

/** Start squares (the coloured square where each seat enters the track). */
const STARTS: readonly (readonly [number, number, PawnColor])[] = [
  [6, 1, 'red'],
  [1, 8, 'green'],
  [8, 13, 'yellow'],
  [13, 6, 'blue'],
];

/** Safe star squares, as [row, col]. */
export const MINI_STARS: readonly (readonly [number, number])[] = [
  [8, 2],
  [2, 6],
  [6, 12],
  [12, 8],
];

function seatOf(row: number, col: number): PawnColor | null {
  for (const [r, c, seat] of STARTS) {
    if (r === row && c === col) {
      return seat;
    }
  }
  if (row === 7 && col >= 1 && col <= 5) {
    return 'red';
  }
  if (col === 7 && row >= 1 && row <= 5) {
    return 'green';
  }
  if (row === 7 && col >= 9 && col <= 13) {
    return 'yellow';
  }
  if (col === 7 && row >= 9 && row <= 13) {
    return 'blue';
  }
  return null;
}

/** The 72 track cells of the cross (homes and the centre are drawn separately). */
export function miniCells(): MiniCell[] {
  const cells: MiniCell[] = [];
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 15; col++) {
      const inHome = (row < 6 || row > 8) && (col < 6 || col > 8);
      const inCentre = row >= 6 && row <= 8 && col >= 6 && col <= 8;
      if (!inHome && !inCentre) {
        cells.push({ row, col, seat: seatOf(row, col) });
      }
    }
  }
  return cells;
}

/** A five-pointed star centred on a cell, as polygon points. */
export function starPoints(row: number, col: number): { x: number; y: number }[] {
  const cx = col * MINI_CELL + MINI_CELL / 2;
  const cy = row * MINI_CELL + MINI_CELL / 2;
  return Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 3.5 : 8;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
}

/** The four triangles of the centre, pointing in from each seat's side. */
export function centreTriangles(): { seat: PawnColor; points: { x: number; y: number }[] }[] {
  const a0 = 6 * MINI_CELL;
  const a1 = 9 * MINI_CELL;
  const c = { x: 7.5 * MINI_CELL, y: 7.5 * MINI_CELL };
  return [
    { seat: 'red', points: [{ x: a0, y: a0 }, c, { x: a0, y: a1 }] },
    { seat: 'green', points: [{ x: a0, y: a0 }, c, { x: a1, y: a0 }] },
    { seat: 'yellow', points: [{ x: a1, y: a0 }, c, { x: a1, y: a1 }] },
    { seat: 'blue', points: [{ x: a0, y: a1 }, c, { x: a1, y: a1 }] },
  ];
}
