/** Snakes & Ladders data types. Normative description: rules-spec/snakes/RULES.md. */
import type { RngState } from '../../core/rng';

export type EndCondition = 'firstFinisher' | 'allButOne';

/** A snake (to < from) or ladder (to > from). */
export interface Jump {
  readonly from: number;
  readonly to: number;
}

/** House rules, validated by rules-spec/snakes/house-rules.schema.json (see validateConfig). */
export interface SnakesConfig {
  readonly players: number;
  readonly ladders: readonly Jump[];
  readonly snakes: readonly Jump[];
  readonly exactFinish: boolean;
  readonly extraTurnOnSix: boolean;
  readonly endCondition: EndCondition;
}

export type Phase = 'roll' | 'over';

export interface SnakesState {
  readonly config: SnakesConfig;
  /** positions[player]: 0 before the board, 1..100 on it, 100 finished. */
  readonly positions: readonly number[];
  readonly current: number;
  readonly phase: Phase;
  readonly finished: readonly number[];
  readonly rng: RngState;
}

export type SnakesMove = { readonly type: 'roll' };

export type SnakesEvent =
  | { type: 'rolled'; player: number; value: number }
  | { type: 'noMove'; player: number }
  | { type: 'moved'; player: number; from: number; to: number }
  | { type: 'climbed'; player: number; from: number; to: number }
  | { type: 'bitten'; player: number; from: number; to: number }
  | { type: 'playerFinished'; player: number; place: number }
  | { type: 'turnChanged'; player: number }
  | { type: 'gameOver'; ranking: number[] };

export interface SnakesResult {
  readonly ranking: readonly number[];
}

export const START = 0;
export const FINISH = 100;
export const MAX_JUMPS = 30;
