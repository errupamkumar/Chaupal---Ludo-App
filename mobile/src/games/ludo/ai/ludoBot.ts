/**
 * Computer opponents for offline play (FR-06, three difficulty levels). Every level is
 * deterministic for a given state, so a saved game resumes exactly and tests are repeatable:
 * - easy: picks a legal move pseudo-randomly (seeded from the game state), like a beginner;
 * - medium: scores every legal move with a simple heuristic and picks the best;
 * - hard: also weighs how many opponents threaten a square, hunts advanced tokens and plays safe.
 * Ties go to the lowest token. In Team Up the partner is never treated as a threat or a target.
 */
import { apply, globalSquare, legalMoves, partnerOf } from '../engine/ludo';
import {
  HOME,
  LAST_TRACK_POSITION,
  SEAT_SPACING,
  TRACK_LENGTH,
  YARD,
  type LudoEvent,
  type LudoMove,
  type LudoState,
} from '../engine/types';

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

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

/** Tunables of the hard level (FR-23 will move bot tuning to remote config). */
const HARD = {
  home: 70,
  outOfYard: 8,
  homeColumn: 8,
  opponentShare: 0.6,
  extraTurn: 10,
  hunt: 0.5,
  win: 1000,
} as const;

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

function isOpponent(state: LudoState, player: number, other: number): boolean {
  return other !== player && other !== partnerOf(state.config, player);
}

/**
 * How many opponent tokens could land on `position` of `player` with their next roll: tokens on
 * the track 1..6 squares behind, plus one per opponent with a yard token when the square is that
 * opponent's (unsafe) start square.
 */
export function threatCount(state: LudoState, player: number, position: number): number {
  if (position < 0 || position > LAST_TRACK_POSITION) {
    return 0;
  }
  const square = globalSquare(state.seats[player] ?? 0, position);
  if (state.config.safeSquares.includes(square)) {
    return 0;
  }
  let threats = 0;
  state.tokens.forEach((row, other) => {
    if (!isOpponent(state, player, other)) {
      return;
    }
    const seat = state.seats[other] ?? 0;
    for (const pos of row) {
      if (pos >= 0 && pos <= LAST_TRACK_POSITION) {
        const distance = (square - globalSquare(seat, pos) + TRACK_LENGTH) % TRACK_LENGTH;
        threats += distance >= 1 && distance <= 6 ? 1 : 0;
      }
    }
    if (row.includes(YARD) && square === (SEAT_SPACING * seat) % TRACK_LENGTH) {
      threats += 1;
    }
  });
  return threats;
}

/** Whether an opponent token could hit `position` of `player` with its next roll. */
export function isThreatened(state: LudoState, player: number, position: number): boolean {
  return threatCount(state, player, position) > 0;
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

/** Opponent tokens 1..6 squares ahead of `square` on unsafe squares: targets for next turn. */
function huntValue(state: LudoState, player: number, square: number): number {
  let value = 0;
  state.tokens.forEach((row, other) => {
    if (!isOpponent(state, player, other)) {
      return;
    }
    for (const pos of row) {
      if (pos >= 0 && pos <= LAST_TRACK_POSITION) {
        const target = globalSquare(state.seats[other] ?? 0, pos);
        const ahead = (target - square + TRACK_LENGTH) % TRACK_LENGTH;
        if (ahead >= 1 && ahead <= 6 && !state.config.safeSquares.includes(target)) {
          value += 4 + pos * 0.1;
        }
      }
    }
  });
  return value;
}

/** What a token is worth to its owner: distance covered, plus safety in the home column. */
function tokenValue(position: number): number {
  if (position === YARD) {
    return 0;
  }
  if (position === HOME) {
    return HARD.home;
  }
  return position + HARD.outOfYard + (position > LAST_TRACK_POSITION ? HARD.homeColumn : 0);
}

/** Expected loss of a token: chance that at least one threatening token rolls the exact number. */
function risk(state: LudoState, player: number, position: number): number {
  const threats = threatCount(state, player, position);
  return threats === 0 ? 0 : (1 - (5 / 6) ** threats) * tokenValue(position);
}

/** Static evaluation of a position for `me` (and partner): own value minus opponents' value. */
function evaluate(state: LudoState, me: number): number {
  const partner = partnerOf(state.config, me);
  const opponents = state.tokens.length - (partner === null ? 1 : 2);
  const opponentWeight = opponents <= 1 ? 1 : HARD.opponentShare;
  let score = 0;
  state.tokens.forEach((row, player) => {
    const own = player === me || player === partner;
    for (const position of row) {
      const value = tokenValue(position) - risk(state, player, position);
      score += own ? value : -opponentWeight * value;
    }
  });
  return score;
}

/**
 * The value for `me` of the next player's turn, averaged over their six possible rolls, assuming
 * they answer each roll with the reply that is worst for `me` (expectimax, one reply deep).
 */
function expectedAfterReply(state: LudoState, me: number): number {
  const mover = state.current;
  let total = 0;
  for (let dice = 1; dice <= 6; dice++) {
    const rolled: LudoState = { ...state, phase: 'move', dice };
    const replies = legalMoves(rolled, mover);
    if (replies.length === 0) {
      total += evaluate(state, me);
      continue;
    }
    let worst = Infinity;
    for (const reply of replies) {
      worst = Math.min(worst, evaluate(apply(rolled, reply).state, me));
    }
    total += worst;
  }
  return total / 6;
}

/** Hard level: the move with the best expected position after the next player's reply. */
function scoreHardMove(state: LudoState, token: number): number {
  const me = state.current;
  const { state: after } = apply(state, { type: 'move', token });
  if (after.phase === 'over') {
    return evaluate(after, me) + HARD.win;
  }
  const partner = partnerOf(state.config, me);
  const ourTurnNext = after.current === me || after.current === partner;
  const value = ourTurnNext ? evaluate(after, me) + HARD.extraTurn : expectedAfterReply(after, me);
  const to = after.tokens[me]?.[token] ?? YARD;
  const hunt =
    to >= 0 && to <= LAST_TRACK_POSITION
      ? huntValue(after, me, globalSquare(state.seats[me] ?? 0, to)) * HARD.hunt
      : 0;
  return value + hunt;
}

function bestBy(legal: readonly LudoMove[], score: (token: number) => number): LudoMove {
  let best = legal[0] as LudoMove;
  let bestScore = -Infinity;
  for (const move of legal) {
    if (move.type === 'move') {
      const value = score(move.token);
      if (value > bestScore) {
        best = move;
        bestScore = value;
      }
    }
  }
  return best;
}

/** Easy level: a legal move chosen pseudo-randomly, but reproducibly, from the game state. */
function chooseEasy(state: LudoState, legal: readonly LudoMove[]): LudoMove | undefined {
  const mix = state.tokens.flat().reduce((h, p) => (h * 31 + p + 2) % 1_000_003, 7);
  const index = (mix + state.rng.counter * 17 + (state.dice ?? 0) * 101) % legal.length;
  return legal[index];
}

/** The medium-level choice for the current player; undefined if it has nothing to do. */
export function chooseMove(
  state: LudoState,
  weights: BotWeights = NORMAL_BOT,
): LudoMove | undefined {
  const legal = legalMoves(state, state.current);
  const first = legal[0];
  if (!first || first.type === 'roll') {
    return first;
  }
  return bestBy(legal, token => scoreMove(state, token, weights));
}

/** The move of a computer player at the given level; undefined if it has nothing to do. */
export function chooseMoveAt(state: LudoState, difficulty: Difficulty): LudoMove | undefined {
  const legal = legalMoves(state, state.current);
  const first = legal[0];
  if (!first || first.type === 'roll' || legal.length === 1) {
    return first;
  }
  switch (difficulty) {
    case 'easy':
      return chooseEasy(state, legal);
    case 'medium':
      return chooseMove(state, NORMAL_BOT);
    case 'hard':
      return bestBy(legal, token => scoreHardMove(state, token));
  }
}
