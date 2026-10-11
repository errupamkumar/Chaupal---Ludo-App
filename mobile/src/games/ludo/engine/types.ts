/** Ludo data types. Normative description: rules-spec/ludo/RULES.md. */
import type { RngState } from '../../core/rng';

export type EndCondition = 'firstFinisher' | 'allButOne';

/** House rules, validated by rules-spec/ludo/house-rules.schema.json (see validateConfig). */
export interface LudoConfig {
  readonly players: number;
  readonly tokensPerPlayer: number;
  readonly entryRolls: readonly number[];
  readonly extraTurnOnSix: boolean;
  readonly forfeitAfterConsecutiveSixes: number;
  readonly extraTurnOnCapture: boolean;
  readonly extraTurnOnHome: boolean;
  readonly safeSquares: readonly number[];
  readonly endCondition: EndCondition;
  /** 2 vs 2 "Team Up": players 0+2 against 1+3 (needs 4 players). */
  readonly teams: boolean;
}

export type Phase = 'roll' | 'move' | 'over';

export interface LudoState {
  readonly config: LudoConfig;
  readonly seats: readonly number[];
  /** tokens[player][token]: -1 yard, 0..50 main track, 51..55 home column, 56 home. */
  readonly tokens: readonly (readonly number[])[];
  readonly current: number;
  readonly phase: Phase;
  readonly dice: number | null;
  readonly sixesInRow: number;
  readonly finished: readonly number[];
  readonly rng: RngState;
}

export type LudoMove =
  | { readonly type: 'roll' }
  | { readonly type: 'move'; readonly token: number };

export type LudoEvent =
  | { type: 'rolled'; player: number; value: number }
  | { type: 'forfeited'; player: number }
  | { type: 'noMove'; player: number }
  | { type: 'entered'; player: number; token: number }
  | { type: 'moved'; player: number; token: number; from: number; to: number }
  | { type: 'captured'; player: number; token: number; by: number }
  | { type: 'reachedHome'; player: number; token: number }
  | { type: 'playerFinished'; player: number; place: number }
  | { type: 'turnChanged'; player: number }
  | { type: 'gameOver'; ranking: number[] };

export interface LudoResult {
  readonly ranking: readonly number[];
}

export const YARD = -1;
export const LAST_TRACK_POSITION = 50;
export const HOME = 56;
export const TRACK_LENGTH = 52;
export const SEAT_SPACING = 13;
