import { colors } from './tokens';

export interface ConfettiPiece {
  /** Starting x position in dp. */
  readonly x: number;
  readonly delay: number;
  readonly duration: number;
  /** Sideways sway amplitude in dp. */
  readonly drift: number;
  /** Total rotation in degrees over the fall. */
  readonly spin: number;
  readonly color: string;
  readonly width: number;
  readonly height: number;
}

const PALETTE = [
  colors.primary,
  colors.marigold,
  colors.leaf,
  colors.secondary,
  colors.seat.yellow,
  colors.highlight,
];

/**
 * A fixed, seeded layout for a confetti burst, so it looks the same on every device and in tests.
 * Pieces are spread evenly across the width with some jitter, and fall at slightly different speeds.
 */
export function confettiPieces(count: number, width: number, seed = 7): ConfettiPiece[] {
  const modulus = 2_147_483_647;
  let state = Math.abs(Math.trunc(seed)) % modulus || 1;
  const random = () => {
    // Park-Miller: tiny and good enough for a decoration (products stay below 2^53).
    state = (state * 16_807) % modulus;
    return (state - 1) / (modulus - 1);
  };
  const lane = width / Math.max(1, count);
  return Array.from({ length: count }, (_, i) => ({
    x: Math.min(width - 8, Math.max(0, i * lane + random() * lane)),
    delay: Math.round(random() * 700),
    duration: 2200 + Math.round(random() * 1400),
    drift: 12 + random() * 28,
    spin: (random() < 0.5 ? -1 : 1) * (180 + random() * 540),
    color: PALETTE[i % PALETTE.length] ?? colors.marigold,
    width: 7 + Math.round(random() * 5),
    height: 11 + Math.round(random() * 7),
  }));
}
