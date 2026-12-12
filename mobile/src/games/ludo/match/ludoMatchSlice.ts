/**
 * The offline Ludo match on this phone (FR-06): vs computer at three levels, or pass-and-play.
 * Every move goes through the shared engine, so the UI can never put the game in a state the rules
 * do not allow.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Controller, PlayMode, SeatPlayer } from '../../core/players';
import { IllegalMoveError } from '../../core/types';
import { chooseMoveAt, type Difficulty } from '../ai/ludoBot';
import { latestRoll, type LastRoll } from './status';
import { apply, initialState, isTerminal, legalMoves, result } from '../engine/ludo';
import type { LudoConfig, LudoEvent, LudoMove, LudoState } from '../engine/types';

export type { Controller } from '../../core/players';

export interface LudoMatchState {
  readonly game: LudoState | null;
  readonly controllers: readonly Controller[];
  /** Names and avatars by player; empty for matches saved by an older version. */
  readonly players: readonly SeatPlayer[];
  readonly difficulty: Difficulty;
  readonly mode: PlayMode;
  /** Rotates the seat colours so that seat 0 shows the colour the player picked. */
  readonly colorOffset: number;
  readonly lastEvents: readonly LudoEvent[];
  readonly moveCount: number;
  readonly lastRoll: LastRoll | null;
  readonly error: string | null;
}

export const initialLudoMatch: LudoMatchState = {
  game: null,
  controllers: [],
  players: [],
  difficulty: 'medium',
  mode: 'computer',
  colorOffset: 0,
  lastEvents: [],
  moveCount: 0,
  lastRoll: null,
  error: null,
};

export interface OfflineMatchSetup {
  readonly config: LudoConfig;
  readonly seed: string;
  readonly controllers: readonly Controller[];
  readonly players?: readonly SeatPlayer[];
  readonly difficulty?: Difficulty;
  readonly mode?: PlayMode;
  readonly colorOffset?: number;
}

const ludoMatchSlice = createSlice({
  name: 'ludoMatch',
  initialState: initialLudoMatch,
  reducers: {
    offlineMatchStarted(_, action: PayloadAction<OfflineMatchSetup>) {
      const { config, seed, controllers, players, difficulty, mode, colorOffset } = action.payload;
      if (controllers.length !== config.players) {
        throw new RangeError('one controller per player is required');
      }
      if (players && players.length !== config.players) {
        throw new RangeError('one name per player is required');
      }
      return {
        ...initialLudoMatch,
        game: initialState(config, seed),
        controllers,
        players: players ?? [],
        difficulty: difficulty ?? initialLudoMatch.difficulty,
        mode: mode ?? initialLudoMatch.mode,
        colorOffset: (((colorOffset ?? 0) % 4) + 4) % 4,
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

/** The computer's next move if it is a computer's turn, at the match's difficulty. */
export function pendingBotMove(match: LudoMatchState): LudoMove | undefined {
  return currentController(match) === 'bot' && match.game
    ? chooseMoveAt(match.game, match.difficulty)
    : undefined;
}

/** Tokens the human whose turn it is may tap right now. */
export function movableTokensForHuman(match: LudoMatchState): number[] {
  if (!match.game || currentController(match) !== 'human') {
    return [];
  }
  return legalMoves(match.game, match.game.current).flatMap(move =>
    move.type === 'move' ? [move.token] : [],
  );
}

/**
 * The human's move when choosing makes no difference, played automatically (FR-06 UX): one token
 * can move, or every token that can move stands on the same spot (all in the yard on a 6, or two on
 * one square), so any of them gives the same game.
 */
export function forcedHumanMove(match: LudoMatchState): LudoMove | undefined {
  const tokens = movableTokensForHuman(match);
  const first = tokens[0];
  const row = match.game?.tokens[match.game.current];
  if (first === undefined || !row) {
    return undefined;
  }
  const spots = new Set(tokens.map(token => row[token]));
  return spots.size === 1 ? { type: 'move', token: first } : undefined;
}

export function finalRanking(match: LudoMatchState): readonly number[] | null {
  return match.game && isTerminal(match.game) ? result(match.game).ranking : null;
}
