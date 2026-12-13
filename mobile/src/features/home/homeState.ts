/**
 * Which wide button Home shows under "What shall we play today?" (redesign round 2):
 *
 * - `continue`: a game was left unfinished → Marigold "▶️ Continue your game".
 * - `playAgain`: games have been played and none is waiting → Marigold "🔁 Play again".
 * - `learn`: a brand-new player → Indigo "🎓 New here? Learn in 1 minute".
 *
 * "Continue" never shows for a new player or after a game has ended.
 */
import { XP, levelOf, xpForLevel } from '../profile/profileSlice';

export type HomeButton = 'learn' | 'continue' | 'playAgain';

export function homeButton({
  unfinished,
  played,
}: {
  /** A saved game that has not ended yet (Ludo or Snakes & Ladders). */
  readonly unfinished: boolean;
  /** Matches finished on this phone, all games together. */
  readonly played: number;
}): HomeButton {
  if (unfinished) {
    return 'continue';
  }
  return played > 0 ? 'playAgain' : 'learn';
}

/** Wins still needed to reach the next level (each win is worth XP.win). */
export function winsToNextLevel(xp: number): number {
  const next = xpForLevel(levelOf(xp) + 1);
  return Math.max(1, Math.ceil((next - Math.max(0, xp)) / XP.win));
}
