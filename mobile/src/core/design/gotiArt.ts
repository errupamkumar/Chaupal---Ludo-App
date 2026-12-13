/**
 * The standing pawn (goti) from docs/redesign/assets/goti-*.svg: round head with a highlight, thin
 * collar, flared body, wide base and a soft shadow. Units are the art's view box: x −12…12,
 * y −31…5, with the origin at the centre of the base (where the pawn stands on a square).
 */
import { colors } from './tokens';

export type PawnColor = keyof typeof colors.seat;

export const PAWN_VIEW = { left: -12, top: -31, width: 24, height: 36 } as const;

export const PAWN_BASE_PATH = 'M-8.2 -3v2.4a8.2 2.9 0 0 0 16.4 0V-3z';
export const PAWN_BODY_PATH =
  'M-6.9 -3.4C-6.3 -9.2 -4.7 -13.8 -3.4 -17.4h6.8C4.7 -13.8 6.3 -9.2 6.9 -3.4z';
export const PAWN_GLOSS_PATH = 'M-4 -6 C-3.6 -10 -2.8 -13 -2.2 -15.6';

/** Ellipses as [cx, cy, rx, ry]. */
export const PAWN_SHADOW = [0, 1.2, 10, 3.2] as const;
export const PAWN_BASE_TOP = [0, -3, 8.2, 2.9] as const;
export const PAWN_COLLAR = [0, -17.4, 4.6, 1.8] as const;
export const PAWN_HEAD = { cx: 0, cy: -23.2, r: 6.4 } as const;
export const PAWN_SHINE = [-2.3, -25.6, 2.1, 1.4] as const;

/** Body gradient stops (left to right) and head gradient stops (centre out) for a seat colour. */
export function pawnGradients(color: PawnColor) {
  const deep = colors.seatDeep[color];
  const light = colors.seatLight[color];
  const seat = colors.seat[color];
  return {
    body: { colors: [deep, light, seat, deep], positions: [0, 0.28, 0.5, 1] },
    head: { colors: [light, seat, deep], positions: [0, 0.45, 1] },
  };
}

/** Rect of an ellipse given as [cx, cy, rx, ry]. */
export function ovalRect([cx, cy, rx, ry]: readonly [number, number, number, number]) {
  return { x: cx - rx, y: cy - ry, width: 2 * rx, height: 2 * ry };
}
