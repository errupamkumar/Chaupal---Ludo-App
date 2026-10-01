/**
 * Computer opponent for offline play (FR-06). Deterministic: it scores every legal move with a
 * simple heuristic and picks the best, breaking ties by the lowest token. Difficulty levels
 * (FR-06, Milestone 2) will tune these weights through configuration.
 */
import { apply, globalSquare, legalMoves } from '../engine/ludo';
import {
  LAST_TRACK_POSITION,
  YARD,
  type LudoEvent,
  type LudoMove,
  type LudoState,
} from '../engine/types';

export interface BotWeights {
  readonly capture: number;
  readonly reachHome: number;
  readonly enter: number;
  readonly enterHomeColumn: number;
  readonly landOnSafe: number;
  readonly escapeDanger: number;
  readonly endInDanger: number;
  readonly progressPerStep: number;
}

export const NORMAL_BOT: BotWeights = {
  capture: 100,
  reachHome: 80,
  enter: 60,
  enterHomeColumn: 40,
  landOnSafe: 20,
  escapeDanger: 30,
  endInDanger: -45,
  progressPerStep: 0.1,
};

/** Whether an opponent token stands 1..6 squares behind `position` of `player` on the track. */
export function isThreatened(state: LudoState, player: number, position: number): boolean {
  if (position < 0 || position > LAST_TRACK_POSITION) {
    return false;
  }
  const square = globalSquare(state.seats[player] ?? 0, position);
  if (state.config.safeSquares.includes(square)) {
    return false;
  }
  return state.tokens.some((row, other) => {
    if (other === player) {
      return false;
    }
    const seat = state.seats[other] ?? 0;
    return row.some(pos => {
      if (pos < 0 || pos > LAST_TRACK_POSITION) {
        return false;
      }
      const distance = (square - globalSquare(seat, pos) + 52) % 52;
      return distance >= 1 && distance <= 6;
    });
  });
}

function scoreMove(state: LudoState, token: number, weights: BotWeights): number {
  const player = state.current;
  const from = state.tokens[player]?.[token] ?? YARD;
  const { state: after, events } = apply(state, { type: 'move', token });
  const to = after.tokens[player]?.[token] ?? YARD;
  const has = (type: LudoEvent['type']) => events.some(e => e.type === type);

  let score = 0;
  if (has('captured')) {
    score += weights.capture;
  }
  if (has('reachedHome')) {
    score += weights.reachHome;
  }
  if (from === YARD) {
    score += weights.enter;
  }
  if (from <= LAST_TRACK_POSITION && to > LAST_TRACK_POSITION) {
    score += weights.enterHomeColumn;
  }
  if (
    to <= LAST_TRACK_POSITION &&
    state.config.safeSquares.includes(globalSquare(state.seats[player] ?? 0, to))
  ) {
    score += weights.landOnSafe;
  }
  if (from !== YARD && isThreatened(state, player, from)) {
    score += weights.escapeDanger;
  }
  if (isThreatened(after, player, to)) {
    score += weights.endInDanger;
  }
  return score + Math.max(0, to - Math.max(from, 0)) * weights.progressPerStep;
}

/** The bot's choice for the current player; undefined if it has nothing to do. */
export function chooseMove(
  state: LudoState,
  weights: BotWeights = NORMAL_BOT,
): LudoMove | undefined {
  const legal = legalMoves(state, state.current);
  const first = legal[0];
  if (!first || first.type === 'roll') {
    return first;
  }
  let best = first;
  let bestScore = -Infinity;
  for (const move of legal) {
    if (move.type === 'move') {
      const score = scoreMove(state, move.token, weights);
      if (score > bestScore) {
        best = move;
        bestScore = score;
      }
    }
  }
  return best;
}
