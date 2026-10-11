/**
 * Offline match setups (FR-06). House rules mirror rules-spec/ludo/presets.json; they move to
 * remote config with live-ops in Milestone 3 (FR-23).
 */
import type { LudoConfig } from '../engine/types';
import type { Controller } from './ludoMatchSlice';

const DESI_DEFAULTS = {
  entryRolls: [6],
  extraTurnOnSix: true,
  forfeitAfterConsecutiveSixes: 3,
  extraTurnOnCapture: true,
  extraTurnOnHome: true,
  safeSquares: [0, 8, 13, 21, 26, 34, 39, 47],
  teams: false,
} as const;

export const QUICK_CONFIG: LudoConfig = {
  ...DESI_DEFAULTS,
  players: 2,
  tokensPerPlayer: 2,
  endCondition: 'firstFinisher',
};

export const CLASSIC_CONFIG: LudoConfig = {
  ...DESI_DEFAULTS,
  players: 4,
  tokensPerPlayer: 4,
  endCondition: 'allButOne',
};

export interface MatchSetup {
  readonly config: LudoConfig;
  readonly controllers: readonly Controller[];
}

export const QUICK_VS_COMPUTER: MatchSetup = {
  config: QUICK_CONFIG,
  controllers: ['human', 'bot'],
};

export const CLASSIC_VS_COMPUTER: MatchSetup = {
  config: CLASSIC_CONFIG,
  controllers: ['human', 'bot', 'bot', 'bot'],
};

/** Pauses that make the computer's turns and forced moves readable (UX tunables). */
export const TIMING = { botThinkMs: 700, forcedMoveMs: 450 } as const;
