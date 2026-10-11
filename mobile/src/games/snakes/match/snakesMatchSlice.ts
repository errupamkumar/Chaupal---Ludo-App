/**
 * The offline Snakes & Ladders match on this phone (FR-05, FR-06): vs computer or pass-and-play.
 * Every roll goes through the shared engine.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Controller, PlayMode, SeatPlayer } from '../../core/players';
import { IllegalMoveError } from '../../core/types';
import { apply, initialState, isTerminal, result } from '../engine/snakes';
import type { SnakesConfig, SnakesEvent, SnakesState } from '../engine/types';

export interface SnakesRoll {
  readonly player: number;
  readonly value: number;
}

export interface SnakesMatchState {
  readonly game: SnakesState | null;
  /** Which board preset (rules-spec/snakes/presets.json) the game uses, for its artwork. */
  readonly board: string;
  readonly controllers: readonly Controller[];
  readonly players: readonly SeatPlayer[];
  readonly mode: PlayMode;
  readonly lastEvents: readonly SnakesEvent[];
  readonly moveCount: number;
  readonly lastRoll: SnakesRoll | null;
  readonly error: string | null;
}

export const initialSnakesMatch: SnakesMatchState = {
  game: null,
  board: 'classic',
  controllers: [],
  players: [],
  mode: 'computer',
  lastEvents: [],
  moveCount: 0,
  lastRoll: null,
  error: null,
};

export interface SnakesMatchSetup {
  readonly config: SnakesConfig;
  readonly board: string;
  readonly seed: string;
  readonly players: readonly SeatPlayer[];
  readonly mode: PlayMode;
}

const snakesMatchSlice = createSlice({
  name: 'snakesMatch',
  initialState: initialSnakesMatch,
  reducers: {
    snakesMatchStarted(_, action: PayloadAction<SnakesMatchSetup>) {
      const { config, board, seed, players, mode } = action.payload;
      if (players.length !== config.players) {
        throw new RangeError('one player per seat is required');
      }
      return {
        ...initialSnakesMatch,
        game: initialState(config, seed),
        board,
        controllers: players.map(p => p.controller),
        players,
        mode,
      };
    },
    snakesRolled(state) {
      if (!state.game) {
        return state;
      }
      try {
        const applied = apply(state.game as SnakesState, { type: 'roll' });
        const rolled = applied.events.find(e => e.type === 'rolled');
        return {
          ...state,
          game: applied.state,
          lastEvents: applied.events,
          moveCount: state.moveCount + 1,
          lastRoll:
            rolled?.type === 'rolled'
              ? { player: rolled.player, value: rolled.value }
              : state.lastRoll,
          error: null,
        };
      } catch (error) {
        if (error instanceof IllegalMoveError) {
          return { ...state, error: error.message };
        }
        throw error;
      }
    },
    snakesMatchCleared() {
      return initialSnakesMatch;
    },
  },
});

export const { snakesMatchStarted, snakesRolled, snakesMatchCleared } = snakesMatchSlice.actions;
export const snakesMatchReducer = snakesMatchSlice.reducer;

/** Who acts now, or null when there is no running game. */
export function currentSnakesController(match: SnakesMatchState): Controller | null {
  if (!match.game || isTerminal(match.game)) {
    return null;
  }
  return match.controllers[match.game.current] ?? null;
}

export function snakesRanking(match: SnakesMatchState): readonly number[] | null {
  return match.game && isTerminal(match.game) ? result(match.game).ranking : null;
}

/** The most notable thing that just happened, as an i18n key. */
export function snakesNotice(events: readonly SnakesEvent[]): string | null {
  if (events.some(e => e.type === 'playerFinished')) {
    return 'snakes.finished';
  }
  if (events.some(e => e.type === 'bitten')) {
    return 'snakes.bitten';
  }
  if (events.some(e => e.type === 'climbed')) {
    return 'snakes.climbed';
  }
  if (events.some(e => e.type === 'noMove')) {
    return 'snakes.exactRoll';
  }
  return null;
}
