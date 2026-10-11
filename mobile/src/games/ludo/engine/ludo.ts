/**
 * Ludo engine (FR-03). Pure functions implementing rules-spec/ludo/RULES.md; section numbers in
 * comments refer to that document. The Java engine (com.chaupal.rules.ludo) implements the same
 * rules and both must pass every fixture in rules-spec/ludo/fixtures.
 */
import { IllegalMoveError } from '../../core/types';
import type { Applied, GameRules } from '../../core/types';
import { isValidSeed, rollDie } from '../../core/rng';
import { validateConfig } from './config';
import {
  HOME,
  LAST_TRACK_POSITION,
  SEAT_SPACING,
  TRACK_LENGTH,
  YARD,
  type LudoConfig,
  type LudoEvent,
  type LudoMove,
  type LudoResult,
  type LudoState,
} from './types';

const SEATS_BY_PLAYER_COUNT: Record<number, readonly number[]> = {
  2: [0, 2],
  3: [0, 1, 2],
  4: [0, 1, 2, 3],
};

/** §3 */
export function initialState(config: LudoConfig, seed: string): LudoState {
  validateConfig(config);
  if (!isValidSeed(seed)) {
    throw new RangeError('seed must be 64 lowercase hex characters');
  }
  const seats = SEATS_BY_PLAYER_COUNT[config.players] ?? [];
  return {
    config,
    seats,
    tokens: seats.map(() => Array<number>(config.tokensPerPlayer).fill(YARD)),
    current: 0,
    phase: 'roll',
    dice: null,
    sixesInRow: 0,
    finished: [],
    rng: { seed, counter: 0 },
  };
}

/** §1: global main-track square of a token on positions 0..50. */
export function globalSquare(seat: number, position: number): number {
  return (SEAT_SPACING * seat + position) % TRACK_LENGTH;
}

/** §2 Teams: the partner of a player in team play, or null without teams. */
export function partnerOf(config: LudoConfig, player: number): number | null {
  return config.teams ? (player + 2) % 4 : null;
}

/** §6.5 Teams: the players of the team whose members have both finished, if any. */
export function winningTeam(state: LudoState): readonly number[] | null {
  if (!state.config.teams) {
    return null;
  }
  const team = [0, 1]
    .map(first => [first, first + 2])
    .find(members => members.every(player => state.finished.includes(player)));
  return team ?? null;
}

/** §4 */
export function canMove(config: LudoConfig, position: number, dice: number): boolean {
  if (position === YARD) {
    return config.entryRolls.includes(dice);
  }
  return position < HOME && position + dice <= HOME;
}

function movableTokens(state: LudoState, player: number, dice: number): number[] {
  const tokens = state.tokens[player] ?? [];
  return tokens.flatMap((position, token) =>
    canMove(state.config, position, dice) ? [token] : [],
  );
}

/** §4 */
export function legalMoves(state: LudoState, player: number): LudoMove[] {
  if (state.phase === 'over' || player !== state.current) {
    return [];
  }
  if (state.phase === 'roll' || state.dice === null) {
    return [{ type: 'roll' }];
  }
  return movableTokens(state, player, state.dice).map(token => ({
    type: 'move',
    token,
  }));
}

function isLegal(state: LudoState, move: LudoMove): boolean {
  return legalMoves(state, state.current).some(
    legal =>
      legal.type === move.type &&
      (legal.type === 'roll' || (move.type === 'move' && legal.token === move.token)),
  );
}

/** §4–§7 */
export function apply(state: LudoState, move: LudoMove): Applied<LudoState, LudoEvent> {
  if (!isLegal(state, move)) {
    throw new IllegalMoveError(
      `illegal move ${JSON.stringify(move)} for player ${state.current} in phase ${state.phase}`,
    );
  }
  const events: LudoEvent[] = [];
  const next =
    move.type === 'roll' ? applyRoll(state, events) : applyMove(state, move.token, events);
  return { state: next, events };
}

/** §5 */
function applyRoll(state: LudoState, events: LudoEvent[]): LudoState {
  const player = state.current;
  const [dice, rng] = rollDie(state.rng);
  events.push({ type: 'rolled', player, value: dice });
  const sixesInRow = dice === 6 ? state.sixesInRow + 1 : 0;
  const rolled: LudoState = { ...state, rng, sixesInRow };

  const forfeitAfter = state.config.forfeitAfterConsecutiveSixes;
  if (dice === 6 && forfeitAfter > 0 && sixesInRow >= forfeitAfter) {
    events.push({ type: 'forfeited', player });
    return endTurn(rolled, events);
  }
  if (movableTokens(rolled, player, dice).length === 0) {
    events.push({ type: 'noMove', player });
    return endTurn(rolled, events);
  }
  return { ...rolled, phase: 'move', dice };
}

/** §6 */
function applyMove(state: LudoState, token: number, events: LudoEvent[]): LudoState {
  const player = state.current;
  const dice = state.dice ?? 0;
  const from = state.tokens[player]?.[token] ?? YARD;
  const to = from === YARD ? 0 : from + dice;
  const tokens = state.tokens.map(row => [...row]);
  setPosition(tokens, player, token, to);
  events.push(
    from === YARD ? { type: 'entered', player, token } : { type: 'moved', player, token, from, to },
  );

  const captured = captureAt(state, tokens, player, to, events);
  const reachedHome = to === HOME;
  if (reachedHome) {
    events.push({ type: 'reachedHome', player, token });
  }

  let finished = state.finished;
  if (tokens[player]?.every(position => position === HOME)) {
    finished = [...finished, player];
    events.push({ type: 'playerFinished', player, place: finished.length });
  }
  const moved: LudoState = { ...state, tokens, finished };

  if (isGameOver(moved)) {
    const ranking = rankingOf(moved);
    events.push({ type: 'gameOver', ranking });
    return { ...moved, phase: 'over', dice: null };
  }

  const config = state.config;
  const extraTurn =
    (dice === 6 && config.extraTurnOnSix) ||
    (captured && config.extraTurnOnCapture) ||
    (reachedHome && config.extraTurnOnHome);
  if (extraTurn && !finished.includes(player)) {
    return { ...moved, phase: 'roll', dice: null };
  }
  return endTurn(moved, events);
}

function setPosition(tokens: number[][], player: number, token: number, position: number): void {
  const row = tokens[player];
  if (row) {
    row[token] = position;
  }
}

/** §6.2: returns whether anything was captured. Mutates the fresh `tokens` copy only. */
function captureAt(
  state: LudoState,
  tokens: number[][],
  mover: number,
  to: number,
  events: LudoEvent[],
): boolean {
  if (to > LAST_TRACK_POSITION) {
    return false;
  }
  const square = globalSquare(state.seats[mover] ?? 0, to);
  if (state.config.safeSquares.includes(square)) {
    return false;
  }
  let captured = false;
  const partner = partnerOf(state.config, mover);
  tokens.forEach((row, player) => {
    if (player === mover || player === partner) {
      return;
    }
    const seat = state.seats[player] ?? 0;
    row.forEach((position, token) => {
      if (
        position >= 0 &&
        position <= LAST_TRACK_POSITION &&
        globalSquare(seat, position) === square
      ) {
        row[token] = YARD;
        events.push({ type: 'captured', player, token, by: mover });
        captured = true;
      }
    });
  });
  return captured;
}

/** §6.5 */
function isGameOver(state: LudoState): boolean {
  if (state.config.teams) {
    return winningTeam(state) !== null;
  }
  const { endCondition, players } = state.config;
  return endCondition === 'firstFinisher'
    ? state.finished.length >= 1
    : state.finished.length >= players - 1;
}

/** §6.5: progress = Σ (pos + 1); yard counts 0, home 57. */
export function progress(positions: readonly number[]): number {
  return positions.reduce((sum, position) => sum + position + 1, 0);
}

function rankingOf(state: LudoState): number[] {
  const rest = state.tokens
    .map((positions, player) => ({ player, progress: progress(positions) }))
    .filter(entry => !state.finished.includes(entry.player))
    .sort((a, b) => b.progress - a.progress || a.player - b.player)
    .map(entry => entry.player);
  const ranking = [...state.finished, ...rest];
  const winners = winningTeam(state);
  return winners
    ? [...ranking.filter(p => winners.includes(p)), ...ranking.filter(p => !winners.includes(p))]
    : ranking;
}

/** §7 */
function endTurn(state: LudoState, events: LudoEvent[]): LudoState {
  const count = state.tokens.length;
  let current = state.current;
  do {
    current = (current + 1) % count;
  } while (state.finished.includes(current) && current !== state.current);
  events.push({ type: 'turnChanged', player: current });
  return { ...state, current, phase: 'roll', dice: null, sixesInRow: 0 };
}

/** §8 */
export function isTerminal(state: LudoState): boolean {
  return state.phase === 'over';
}

/** §8 */
export function result(state: LudoState): LudoResult {
  if (!isTerminal(state)) {
    throw new IllegalMoveError('the game is not over');
  }
  return { ranking: rankingOf(state) };
}

export const ludoRules: GameRules<LudoConfig, LudoState, LudoMove, LudoEvent, LudoResult> = {
  id: 'ludo',
  initialState,
  legalMoves,
  apply,
  isTerminal,
  result,
};
