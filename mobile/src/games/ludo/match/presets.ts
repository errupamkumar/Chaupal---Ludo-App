/**
 * Offline match setups (FR-06): house rules per variant and the seats of a match. House rules
 * mirror rules-spec/ludo/presets.json; they move to remote config with live-ops (FR-23).
 */
import { BOT_AVATAR, type PlayMode, type SeatPlayer } from '../../core/players';
import type { Difficulty } from '../ai/ludoBot';
import { SEAT_COLORS, type SeatColor } from '../board/geometry';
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

/** Team Up: 2 vs 2, partners sit opposite (players 0+2 against 1+3). */
export const TEAM_CONFIG: LudoConfig = {
  ...CLASSIC_CONFIG,
  endCondition: 'firstFinisher',
  teams: true,
};

export type LudoVariant = 'classic' | 'quick' | 'team';
export const LUDO_VARIANTS: readonly LudoVariant[] = ['classic', 'quick', 'team'];

/** House rules for a variant and player count (Team Up always seats four). */
export function ludoConfigFor(variant: LudoVariant, players: number): LudoConfig {
  if (variant === 'team') {
    return TEAM_CONFIG;
  }
  const base = variant === 'quick' ? QUICK_CONFIG : CLASSIC_CONFIG;
  return { ...base, players };
}

export interface MatchSetup {
  readonly config: LudoConfig;
  readonly controllers: readonly Controller[];
  readonly players?: readonly SeatPlayer[];
  readonly difficulty?: Difficulty;
  readonly mode?: PlayMode;
  readonly colorOffset?: number;
}

export interface SetupChoices {
  readonly variant: LudoVariant;
  readonly players: number;
  readonly mode: PlayMode;
  readonly difficulty: Difficulty;
  /** The colour of the first player (the phone owner); the others follow clockwise. */
  readonly color: SeatColor;
  /** The phone owner. */
  readonly me: Pick<SeatPlayer, 'name' | 'avatar'>;
  /** Names of the other people in pass-and-play, by seat (missing ones are left empty). */
  readonly friends?: readonly Pick<SeatPlayer, 'name' | 'avatar'>[];
}

/** Rotation that gives seat 0 the chosen colour (FR-06: "choose your colour"). */
export function colorOffsetFor(color: SeatColor): number {
  return Math.max(0, SEAT_COLORS.indexOf(color));
}

/** The seats and house rules for what the player picked on the setup screen. */
export function buildLudoSetup(choices: SetupChoices): MatchSetup {
  const config = ludoConfigFor(choices.variant, choices.players);
  const players: SeatPlayer[] = Array.from({ length: config.players }, (_, seat) => {
    if (seat === 0) {
      return { controller: 'human', ...choices.me };
    }
    if (choices.mode === 'computer') {
      return { controller: 'bot', name: '', avatar: BOT_AVATAR };
    }
    const friend = choices.friends?.[seat - 1];
    return { controller: 'human', name: friend?.name ?? '', avatar: friend?.avatar ?? '🙂' };
  });
  return {
    config,
    controllers: players.map(p => p.controller),
    players,
    difficulty: choices.difficulty,
    mode: choices.mode,
    colorOffset: colorOffsetFor(choices.color),
  };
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
