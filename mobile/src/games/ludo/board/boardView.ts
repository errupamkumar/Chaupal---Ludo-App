/**
 * The board as the player sees it (redesign round 2). The board art turns so the viewer's yard is
 * at the bottom-left, but the standing pawns, the yards' inner squares and the names stay upright
 * on the screen. So everything here is in screen cells: 0..15 across and down, from the top-left
 * of the playing area. Pure, so the turning and the stacking are unit-tested.
 */
import { HOME, YARD } from '../engine/types';
import { BOARD_CELLS, cellFor, hopPath, type Cell } from './geometry';

/** Screen corner of a seat's yard: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left. */
export function cornerOf(seat: number, viewerSeat: number | undefined): number {
  return viewerSeat === undefined ? seat : (((seat - viewerSeat - 1) % 4) + 4) % 4;
}

/** Rotation (degrees, clockwise) that brings `seat`'s yard (top-left for seat 0) to the bottom-left. */
export function boardRotation(seat: number): number {
  return -90 * ((((seat % 4) + 4) % 4) + 1);
}

/** Top-left screen cell of each corner's 6 × 6 yard. */
export const CORNER_ORIGINS: readonly Cell[] = [
  { x: 0, y: 0 },
  { x: 9, y: 0 },
  { x: 9, y: 9 },
  { x: 0, y: 9 },
];

/**
 * Centres of the four waiting spots inside a yard, upright on screen: the inner square sits a
 * little high so the owner's name fits under it.
 */
const SPOT_CENTRES: readonly Cell[] = [
  { x: 2, y: 1.75 },
  { x: 4, y: 1.75 },
  { x: 2, y: 3.75 },
  { x: 4, y: 3.75 },
];

/** The yard's inner parchment square, relative to the yard's origin. */
export const INNER_YARD = { x: 1, y: 0.75, size: 4 } as const;
/** Where the owner's name sits in the yard, relative to its origin (a band under the inner square). */
export const NAME_BAND = { y: 4.85, height: 1.05 } as const;

/** Turns a point in board cells (centre-based) by `degrees` around the board's centre. */
export function turn(point: Cell, degrees: number): Cell {
  const c = BOARD_CELLS / 2;
  const a = (degrees * Math.PI) / 180;
  const cos = Math.round(Math.cos(a) * 1e6) / 1e6;
  const sin = Math.round(Math.sin(a) * 1e6) / 1e6;
  const dx = point.x - c;
  const dy = point.y - c;
  return { x: c + dx * cos - dy * sin, y: c + dx * sin + dy * cos };
}

/** Screen centre (in cells) of a token of `seat` at engine `position`. */
export function tokenCentre(
  seat: number,
  position: number,
  token: number,
  viewerSeat: number | undefined,
): Cell {
  if (position === YARD) {
    const origin = CORNER_ORIGINS[cornerOf(seat, viewerSeat)] ?? { x: 0, y: 0 };
    const spot = SPOT_CENTRES[token] ?? { x: 3, y: 2.75 };
    return { x: origin.x + spot.x, y: origin.y + spot.y };
  }
  const cell = cellFor(seat, position, token);
  const degrees = viewerSeat === undefined ? 0 : boardRotation(viewerSeat);
  return turn({ x: cell.x + 0.5, y: cell.y + 0.5 }, degrees);
}

/** The screen centres a token passes through on its way from `from` to `to`, for the hop animation. */
export function hopCentres(
  seat: number,
  from: number,
  to: number,
  token: number,
  viewerSeat: number | undefined,
): Cell[] {
  const steps = hopPath(seat, from, to, token);
  if (steps.length <= 1) {
    return steps.length === 0 ? [] : [tokenCentre(seat, to, token, viewerSeat)];
  }
  // hopPath gives board cells; turn each step the same way as the tokens.
  const degrees = viewerSeat === undefined ? 0 : boardRotation(viewerSeat);
  return steps.map(cell => turn({ x: cell.x + 0.5, y: cell.y + 0.5 }, degrees));
}

export interface PlacedPawn {
  readonly key: string;
  readonly player: number;
  readonly token: number;
  readonly seat: number;
  readonly position: number;
  /** Screen centre of the cell, in cells. */
  readonly x: number;
  readonly y: number;
  /** Drawn size as a share of a normal pawn (smaller when several share a square). */
  readonly scale: number;
}

/**
 * Every token's screen place. Tokens that share a square spread sideways and shrink a little, so
 * each stays visible and tappable. Sorted top to bottom, so pawns lower on the screen draw over
 * the ones behind them, like real pieces on a table.
 */
export function placePawns(
  tokens: readonly (readonly number[])[],
  seats: readonly number[],
  viewerSeat: number | undefined,
): PlacedPawn[] {
  const groups = new Map<string, { player: number; token: number; position: number; at: Cell }[]>();
  tokens.forEach((row, player) =>
    row.forEach((position, token) => {
      const at = tokenCentre(seats[player] ?? 0, position, token, viewerSeat);
      const key = `${at.x.toFixed(2)},${at.y.toFixed(2)}`;
      groups.set(key, [...(groups.get(key) ?? []), { player, token, position, at }]);
    }),
  );
  const placed = [...groups.values()].flatMap(group =>
    group.map(({ player, token, position, at }, i) => {
      const crowd = group.length;
      const spread = crowd > 1 ? (position === HOME ? 0.3 : 0.24) : 0;
      return {
        key: `${player}-${token}`,
        player,
        token,
        seat: seats[player] ?? 0,
        position,
        x: at.x + (i - (crowd - 1) / 2) * spread,
        y: at.y,
        scale: crowd > 1 ? 0.78 : 1,
      };
    }),
  );
  return placed.sort((a, b) => a.y - b.y || a.x - b.x);
}
