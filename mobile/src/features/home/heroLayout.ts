/**
 * Where everything sits in the Home hero, as fractions of its size taken from the prototype
 * (docs/redesign/prototype, 411 × 289 dp hero). Pure numbers, so the layering rules can be tested:
 * the controls and the emblem never overlap, and the board and pawns stay behind them.
 */
import type { PawnColor } from '../../core/design/gotiArt';

/** The prototype phone's width, which its perspective of 700 px was tuned for. */
const PROTOTYPE_WIDTH = 411;
/** The emblem's shape (300 × 186). */
const EMBLEM_ASPECT = 186 / 300;
/**
 * Half-width of the kalash and finial (with a margin), the only part of the emblem allowed beside
 * the top bar; the dome below them is wider. Fractions of the emblem's width.
 */
export const FINIAL_HALF = 12 / 300;
/** How far down the emblem (as a fraction of its width) the finial reaches before the dome. */
export const FINIAL_DEPTH = 22 / 300;

export const HERO_MIN = 236;
export const HERO_MAX = 300;
/** The top bar's row: the profile pill and the round settings button. */
export const BAR_HEIGHT = 48;

/** The hero's height for a window height: about 40% of the screen, within limits. */
export function heroHeight(windowHeight: number): number {
  return Math.round(Math.min(HERO_MAX, Math.max(HERO_MIN, windowHeight * 0.395)));
}

export interface HeroPawn {
  readonly seat: PawnColor;
  /** Centre of the pawn's base. */
  readonly x: number;
  readonly y: number;
  /** Drawn width (the pawn's art is 24 units wide). */
  readonly width: number;
}

export interface HeroLayout {
  readonly barTop: number;
  /** Widest the profile pill may grow without reaching the emblem's dome. */
  readonly pillMax: number;
  readonly emblem: { readonly top: number; readonly width: number; readonly height: number };
  readonly board: { readonly x: number; readonly y: number; readonly size: number };
  readonly perspective: number;
  readonly pawns: readonly HeroPawn[];
  readonly die: { readonly left: number; readonly bottom: number; readonly size: number };
}

export function heroLayout(width: number, height: number, sidePadding = 12): HeroLayout {
  const barTop = Math.round(height * 0.09);
  const emblemWidth = Math.round(Math.min(width * 0.56, height * 0.9));
  const emblemHeight = emblemWidth * EMBLEM_ASPECT;
  // Only the finial may sit beside the bar; the dome starts below the bar.
  const emblemTop = Math.max(height * 0.175, barTop + BAR_HEIGHT - emblemWidth * FINIAL_DEPTH);
  const pillMax = Math.floor(width / 2 - emblemWidth * FINIAL_HALF - sidePadding - 6);
  const size = width * 0.7;
  const board = { x: (width - size) / 2, y: height * 1.47 - size, size };
  // A pawn of width w is 36/24 w tall; its base sits 4/36 of that above the box bottom.
  const pawn = (
    seat: PawnColor,
    side: 'left' | 'right',
    inset: number,
    bottom: number,
    w: number,
  ) => {
    const boxWidth = width * w;
    const centre = width * inset + boxWidth / 2;
    return {
      seat,
      x: side === 'left' ? centre : width - centre,
      y: height * (1 - bottom) - (boxWidth / 24) * 5,
      width: boxWidth,
    };
  };
  return {
    barTop,
    pillMax,
    emblem: { top: Math.round(emblemTop), width: emblemWidth, height: Math.round(emblemHeight) },
    board,
    perspective: (700 * width) / PROTOTYPE_WIDTH,
    // Back pawns first, so the nearer (lower, larger) ones draw over them.
    pawns: [
      pawn('red', 'left', 0.03, 0.16, 0.1),
      pawn('green', 'right', 0.03, 0.16, 0.1),
      pawn('blue', 'left', 0.11, 0.01, 0.125),
      pawn('yellow', 'right', 0.11, 0.01, 0.125),
    ],
    die: {
      left: Math.round(width * 0.64),
      bottom: Math.round(height * 0.04),
      size: Math.round(Math.min(width * 0.12, 56)),
    },
  };
}
