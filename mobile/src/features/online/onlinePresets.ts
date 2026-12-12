/**
 * Which server table a quick match uses, and the house rules of a private room (FR-07). Quick
 * matches only name a table the server defines (strangers never play on rules a client sends);
 * private rooms send their rules, which the server validates strictly.
 */
import { ludoConfigFor, type LudoVariant } from '../../games/ludo/match/presets';
import { SNAKES_BOARDS } from '../../games/snakes/match/presets';
import type { OnlineGameId } from './onlineSlice';

export interface OnlineChoice {
  readonly game: OnlineGameId;
  readonly variant: LudoVariant;
  readonly players: number;
}

/** Quick-match tables offered by the server (backend QuickMatchPresets). */
export function quickMatchPreset(choice: OnlineChoice): string {
  if (choice.game === 'snakes') {
    return choice.players >= 4 ? 'snakes-4' : 'snakes-2';
  }
  if (choice.variant === 'team') {
    return 'ludo-team';
  }
  return `ludo-${choice.variant}-${choice.players >= 4 ? 4 : 2}`;
}

/** Seats at a quick-match table. */
export function quickMatchCapacity(choice: OnlineChoice): number {
  if (choice.game === 'ludo' && choice.variant === 'team') {
    return 4;
  }
  return choice.players >= 4 ? 4 : 2;
}

/** House rules sent when creating a private room. */
export function roomConfig(choice: OnlineChoice): unknown {
  if (choice.game === 'snakes') {
    return { ...SNAKES_BOARDS.classic, players: choice.players };
  }
  return ludoConfigFor(choice.variant, choice.players);
}
