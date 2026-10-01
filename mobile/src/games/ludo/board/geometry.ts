/**
 * Maps engine positions (rules-spec/ludo/RULES.md §1) to cells of the classic 15×15 Ludo board.
 * Columns x and rows y run 0..14 from the top-left. Seat 0 (red) has the top-left yard and travels
 * clockwise from (1, 6); the other seats follow clockwise.
 */
import { HOME, LAST_TRACK_POSITION, SEAT_SPACING, TRACK_LENGTH, YARD } from '../engine/types';

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export const BOARD_CELLS = 15;
export const SEAT_COLORS = ['red', 'green', 'yellow', 'blue'] as const;
export type SeatColor = (typeof SEAT_COLORS)[number];

function run(fromX: number, fromY: number, dx: number, dy: number, length: number): Cell[] {
  return Array.from({ length }, (_, i) => ({
    x: fromX + dx * i,
    y: fromY + dy * i,
  }));
}

/** The 52 main-track cells in global order; global 0 is red's start square. */
export const TRACK: readonly Cell[] = [
  ...run(1, 6, 1, 0, 5), // left arm, upper row, heading right
  ...run(6, 5, 0, -1, 6), // top arm, left column, heading up
  { x: 7, y: 0 },
  ...run(8, 0, 0, 1, 6), // top arm, right column, heading down
  ...run(9, 6, 1, 0, 6), // right arm, upper row, heading right
  { x: 14, y: 7 },
  ...run(14, 8, -1, 0, 6), // right arm, lower row, heading left
  ...run(8, 9, 0, 1, 6), // bottom arm, right column, heading down
  { x: 7, y: 14 },
  ...run(6, 14, 0, -1, 6), // bottom arm, left column, heading up
  ...run(5, 8, -1, 0, 6), // left arm, lower row, heading left
  { x: 0, y: 7 },
  { x: 0, y: 6 },
];

/** Home-column cells (positions 51..55) per seat, outermost first. */
const HOME_COLUMNS: readonly (readonly Cell[])[] = [
  run(1, 7, 1, 0, 5),
  run(7, 1, 0, 1, 5),
  run(13, 7, -1, 0, 5),
  run(7, 13, 0, -1, 5),
];

export const CENTER: Cell = { x: 7, y: 7 };

/** Top-left cell of each seat's 6×6 yard. */
export const YARD_ORIGINS: readonly Cell[] = [
  { x: 0, y: 0 },
  { x: 9, y: 0 },
  { x: 9, y: 9 },
  { x: 0, y: 9 },
];

/** Where a seat's tokens wait in the yard, by token index (fractional cells for centring). */
export function yardSpot(seat: number, token: number): Cell {
  const origin = YARD_ORIGINS[seat] ?? { x: 0, y: 0 };
  const offsets: readonly Cell[] = [
    { x: 1.5, y: 1.5 },
    { x: 3.5, y: 1.5 },
    { x: 1.5, y: 3.5 },
    { x: 3.5, y: 3.5 },
  ];
  const offset = offsets[token] ?? { x: 2.5, y: 2.5 };
  return { x: origin.x + offset.x, y: origin.y + offset.y };
}

/** The board cell for a token of `seat` at engine `position`. */
export function cellFor(seat: number, position: number, token: number): Cell {
  if (position === YARD) {
    return yardSpot(seat, token);
  }
  if (position <= LAST_TRACK_POSITION) {
    const global = (SEAT_SPACING * seat + position) % TRACK_LENGTH;
    return TRACK[global] as Cell;
  }
  if (position < HOME) {
    return HOME_COLUMNS[seat]?.[position - LAST_TRACK_POSITION - 1] ?? CENTER;
  }
  return CENTER;
}

/** Home-column cells of a seat, for drawing the coloured lanes. */
export function homeColumn(seat: number): readonly Cell[] {
  return HOME_COLUMNS[seat] ?? [];
}

/**
 * The cells a token passes through when it moves from `from` to `to`, for step-by-step animation.
 * Entering goes straight to the start square; a captured token glides back to its yard spot.
 */
export function hopPath(seat: number, from: number, to: number, token: number): Cell[] {
  if (from === to) {
    return [];
  }
  if (to === YARD || from === YARD || to < from) {
    return [cellFor(seat, to, token)];
  }
  const cells: Cell[] = [];
  for (let position = from + 1; position <= to; position++) {
    cells.push(cellFor(seat, position, token));
  }
  return cells;
}
