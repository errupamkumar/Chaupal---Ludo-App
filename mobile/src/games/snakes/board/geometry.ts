/**
 * Layout of the 10×10 Snakes & Ladders board. Squares run boustrophedon from the bottom-left:
 * 1–10 left to right on the bottom row, 11–20 right to left above it, and so on up to 100.
 * Cells are (x, y) with x = column 0..9 from the left and y = row 0..9 from the top.
 */
import type { Jump, SnakesEvent } from '../engine/types';

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export const SIZE = 10;

/** The cell of square 1..100. */
export function squareCell(square: number): Cell {
  const index = Math.min(100, Math.max(1, square)) - 1;
  const rowFromBottom = Math.floor(index / SIZE);
  const offset = index % SIZE;
  const x = rowFromBottom % 2 === 0 ? offset : SIZE - 1 - offset;
  return { x, y: SIZE - 1 - rowFromBottom };
}

/** The square shown in a cell (inverse of squareCell). */
export function cellSquare(cell: Cell): number {
  const rowFromBottom = SIZE - 1 - cell.y;
  const offset = rowFromBottom % 2 === 0 ? cell.x : SIZE - 1 - cell.x;
  return rowFromBottom * SIZE + offset + 1;
}

/**
 * The squares a player's token visits in a batch of events, in order: every square it walks over,
 * then the end of a ladder or snake. Empty when the token did not move.
 */
export function walkOf(events: readonly SnakesEvent[], player: number): number[] {
  const path: number[] = [];
  for (const event of events) {
    if (!('player' in event) || event.player !== player) {
      continue;
    }
    if (event.type === 'moved') {
      for (let square = event.from + 1; square <= event.to; square++) {
        path.push(square);
      }
    } else if (event.type === 'climbed' || event.type === 'bitten') {
      path.push(event.to);
    }
  }
  return path;
}

/** How long a batch of events takes to animate. */
export function animationMs(
  events: readonly SnakesEvent[],
  stepMs: number,
  jumpMs: number,
): number {
  let total = 0;
  for (const event of events) {
    if (event.type === 'moved') {
      total += (event.to - event.from) * stepMs;
    } else if (event.type === 'climbed' || event.type === 'bitten') {
      total += jumpMs;
    }
  }
  return total;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Centre of a square in pixels for a board of `cell`-sized squares. */
export function centerOf(square: number, cell: number): Point {
  const c = squareCell(square);
  return { x: (c.x + 0.5) * cell, y: (c.y + 0.5) * cell };
}

/**
 * Control points of an S-shaped cubic Bézier for a snake from its head to its tail: the body bends
 * one way, then the other, perpendicular to the line between the ends.
 */
export function snakeCurve(snake: Jump, cell: number): [Point, Point, Point, Point] {
  const head = centerOf(snake.from, cell);
  const tail = centerOf(snake.to, cell);
  const dx = tail.x - head.x;
  const dy = tail.y - head.y;
  const length = Math.hypot(dx, dy) || 1;
  const bend = Math.min(cell * 1.4, length * 0.35);
  const nx = (-dy / length) * bend;
  const ny = (dx / length) * bend;
  return [
    head,
    { x: head.x + dx / 3 + nx, y: head.y + dy / 3 + ny },
    { x: head.x + (2 * dx) / 3 - nx, y: head.y + (2 * dy) / 3 - ny },
    tail,
  ];
}

/** Where tokens sharing a square sit, so each stays visible (up to four). */
export function spread(index: number, count: number, cell: number): Point {
  if (count <= 1) {
    return { x: 0, y: 0 };
  }
  const d = cell * 0.2;
  const spots: Point[] = [
    { x: -d, y: -d },
    { x: d, y: d },
    { x: d, y: -d },
    { x: -d, y: d },
  ];
  return spots[index % spots.length] ?? { x: 0, y: 0 };
}

/** Table corners in turn order from the viewer, going round like Ludo: ↙ ↖ ↗ ↘. */
const ROUND = [3, 0, 1, 2] as const;

/**
 * The table corner of a player's dice dock (0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left):
 * the viewer at the bottom left, the others round the table in turn order. With two players they
 * sit across from each other.
 */
export function snakesCorner(player: number, viewer: number, count: number): number {
  const turnsAfterViewer = (((player - viewer) % count) + count) % count;
  return (count === 2 ? [3, 1][turnsAfterViewer] : ROUND[turnsAfterViewer]) ?? 3;
}
