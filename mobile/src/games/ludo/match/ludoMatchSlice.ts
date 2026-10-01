/**
 * The Ludo match the player is in (FR-06 offline vs computer; the online mode joins in M1-T9).
 * Every move goes through the shared engine, so the UI can never put the game in a state the
 * rules do not allow.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { IllegalMoveError } from '../../core/types';
import { chooseMove } from '../ai/ludoBot';
import { latestRoll, type LastRoll } from './status';
import { apply, initialState, isTerminal, legalMoves, result } from '../engine/ludo';
import type { LudoConfig, LudoEvent, LudoMove, LudoState } from '../engine/types';

export type Controller = 'human' | 'bot';

export interface LudoMatchState {
  readonly game: LudoState | null;
  readonly controllers: readonly Controller[];
  readonly lastEvents: readonly LudoEvent[];
  readonly moveCount: number;
  readonly lastRoll: LastRoll | null;
  readonly error: string | null;
}

export const initialLudoMatch: LudoMatchState = {
  game: null,
  controllers: [],
  lastEvents: [],
  moveCount: 0,
  lastRoll: null,
  error: null,
};

export interface OfflineMatchSetup {
  readonly config: LudoConfig;
  readonly seed: string;
  readonly controllers: readonly Controller[];
}

const ludoMatchSlice = createSlice({
  name: 'ludoMatch',
  initialState: initialLudoMatch,
  reducers: {
    offlineMatchStarted(_, action: PayloadAction<OfflineMatchSetup>) {
      const { config, seed, controllers } = action.payload;
      if (controllers.length !== config.players) {
        throw new RangeError('one controller per player is required');
      }
      return {
        ...initialLudoMatch,
        game: initialState(config, seed),
        controllers,
      };
    },
    moveRequested(state, action: PayloadAction<LudoMove>) {
      if (!state.game) {
        return state;
      }
      try {
        const applied = apply(state.game as LudoState, action.payload);
        return {
          ...state,
          game: applied.state,
          lastEvents: applied.events,
          moveCount: state.moveCount + 1,
          lastRoll: latestRoll(applied.events, state.lastRoll),
          error: null,
        };
      } catch (error) {
        if (error instanceof IllegalMoveError) {
          return { ...state, error: error.message };
        }
        throw error;
      }
    },
    matchCleared() {
      return initialLudoMatch;
    },
  },
});

export const { offlineMatchStarted, moveRequested, matchCleared } = ludoMatchSlice.actions;
export const ludoMatchReducer = ludoMatchSlice.reducer;

/** Who acts now, or null when there is no running game. */
export function currentController(match: LudoMatchState): Controller | null {
  if (!match.game || isTerminal(match.game)) {
    return null;
  }
  return match.controllers[match.game.current] ?? null;
}

/** The bot's next move if it is a bot's turn. */
export function pendingBotMove(match: LudoMatchState): LudoMove | undefined {
  return currentController(match) === 'bot' && match.game ? chooseMove(match.game) : undefined;
}

/** Tokens the human may tap right now. */
export function movableTokensForHuman(match: LudoMatchState): number[] {
  if (!match.game || currentController(match) !== 'human') {
    return [];
  }
  return legalMoves(match.game, match.game.current).flatMap(move =>
    move.type === 'move' ? [move.token] : [],
  );
}

/** The only possible move when a human has exactly one token to move (auto-play, FR-06 UX). */
export function forcedHumanMove(match: LudoMatchState): LudoMove | undefined {
  const tokens = movableTokensForHuman(match);
  const only = tokens[0];
  return tokens.length === 1 && only !== undefined ? { type: 'move', token: only } : undefined;
}

export function finalRanking(match: LudoMatchState): readonly number[] | null {
  return match.game && isTerminal(match.game) ? result(match.game).ranking : null;
}
