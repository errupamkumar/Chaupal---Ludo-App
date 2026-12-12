/**
 * The game setup as one question per screen (owner feedback, 2026-12-12: "step by step, screen by
 * screen, simple"). Which questions are asked depends on the game and on the answers so far; pure,
 * so every path is unit-tested.
 */
import type { PlayMode } from '../../games/core/players';
import type { LudoVariant } from '../../games/ludo/match/presets';

export type SetupGame = 'ludo' | 'snakes';

export type SetupStep =
  /** Computer or friends on this phone (Team Up and Snakes; the other Home tiles already said). */
  | 'who'
  /** How many players (or how many computers). */
  | 'players'
  /** Everyone's name, every game (prefilled with last time's). */
  | 'names'
  /** The first player's colour (Ludo). */
  | 'color'
  /** How clever the computer is (Ludo vs computer). */
  | 'level'
  /** Full game (4 tokens) or quick game (2 tokens) (Ludo). */
  | 'length'
  /** Which board (Snakes & Ladders). */
  | 'board';

export interface SetupAnswers {
  readonly game: SetupGame;
  readonly mode: PlayMode;
  readonly variant: LudoVariant;
  readonly players: number;
}

export function setupSteps({ game, mode, variant }: SetupAnswers): readonly SetupStep[] {
  if (game === 'snakes') {
    return ['who', 'players', 'names', 'board'];
  }
  if (variant === 'team') {
    return mode === 'computer' ? ['who', 'names', 'color', 'level'] : ['who', 'names', 'color'];
  }
  return mode === 'computer'
    ? ['players', 'names', 'color', 'level', 'length']
    : ['players', 'names', 'color', 'length'];
}

/** Seats in the game (Team Up always seats four). */
export function seatCount({ game, variant, players }: SetupAnswers): number {
  return game === 'ludo' && variant === 'team' ? 4 : players;
}

/** How many names the names step asks for: the phone owner, plus friends sharing the phone. */
export function nameCount(answers: SetupAnswers): number {
  return answers.mode === 'computer' ? 1 : seatCount(answers);
}
