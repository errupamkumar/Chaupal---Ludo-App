/**
 * The choices of the last game set up on this phone, kept with the profile so Home can offer
 * "🔁 Play again" with the same players, colours and board once a match has ended (redesign
 * round 2). Only the answers are stored, never the built match, so an update to the house rules
 * applies to the next game too.
 */
import { AVATARS, type PlayMode } from '../../games/core/players';
import type { Difficulty } from '../../games/ludo/ai/ludoBot';
import { SEAT_COLORS, type SeatColor } from '../../games/ludo/board/geometry';
import { LUDO_VARIANTS, type LudoVariant } from '../../games/ludo/match/presets';
import { SNAKES_BOARD_NAMES } from '../../games/snakes/match/presets';

export interface LudoLastSetup {
  readonly game: 'ludo';
  readonly mode: PlayMode;
  readonly variant: LudoVariant;
  readonly players: number;
  readonly difficulty: Difficulty;
  readonly color: SeatColor;
}

export interface SnakesLastSetup {
  readonly game: 'snakes';
  readonly mode: PlayMode;
  readonly players: number;
  readonly board: string;
}

export type LastSetup = LudoLastSetup | SnakesLastSetup;

const MODES: readonly PlayMode[] = ['computer', 'local'];
const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

const oneOf = <T>(list: readonly T[], value: unknown): value is T => list.includes(value as T);

/** A saved last setup, or null when it is missing or damaged. */
export function restoreLastSetup(saved: unknown): LastSetup | null {
  if (typeof saved !== 'object' || saved === null) {
    return null;
  }
  const s = saved as Record<string, unknown>;
  const players = s.players;
  if (!oneOf(MODES, s.mode) || !Number.isInteger(players)) {
    return null;
  }
  const count = players as number;
  if (count < 2 || count > 4) {
    return null;
  }
  if (
    s.game === 'ludo' &&
    oneOf(LUDO_VARIANTS, s.variant) &&
    oneOf(DIFFICULTIES, s.difficulty) &&
    oneOf(SEAT_COLORS, s.color)
  ) {
    return {
      game: 'ludo',
      mode: s.mode,
      variant: s.variant,
      players: s.variant === 'team' ? 4 : count,
      difficulty: s.difficulty,
      color: s.color,
    };
  }
  if (s.game === 'snakes' && oneOf(SNAKES_BOARD_NAMES, s.board)) {
    return { game: 'snakes', mode: s.mode, players: count, board: s.board };
  }
  return null;
}

/** The face given to the friend at seat `i + 2`: never the phone owner's own face. */
export function friendAvatar(ownAvatar: string, i: number): string {
  const others = AVATARS.filter(a => a !== ownAvatar);
  return others[(i * 3) % others.length] ?? '🙂';
}
