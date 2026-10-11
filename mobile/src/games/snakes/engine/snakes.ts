/**
 * Snakes & Ladders engine (FR-05). Pure functions implementing rules-spec/snakes/RULES.md; section
 * numbers refer to that document. The Java engine (com.chaupal.rules.snakes) implements the same
 * rules and both must pass every fixture in rules-spec/snakes/fixtures.
 */
import { IllegalMoveError } from '../../core/types';
import type { Applied, GameRules } from '../../core/types';
import { isValidSeed, rollDie } from '../../core/rng';
import { validateSnakesConfig } from './config';
import {
  FINISH,
  START,
  type Jump,
  type SnakesConfig,
  type SnakesEvent,
  type SnakesMove,
  type SnakesResult,
  type SnakesState,
} from './types';

/** §3 */
export function initialState(config: SnakesConfig, seed: string): SnakesState {
  validateSnakesConfig(config);
  if (!isValidSeed(seed)) {
    throw new RangeError('seed must be 64 lowercase hex characters');
  }
  return {
    config,
    positions: Array<number>(config.players).fill(START),
    current: 0,
    phase: 'roll',
    finished: [],
    rng: { seed, counter: 0 },
  };
}

/** §4 */
export function legalMoves(state: SnakesState, player: number): SnakesMove[] {
  return state.phase === 'over' || player !== state.current ? [] : [{ type: 'roll' }];
}

/** The ladder or snake starting on `square`, if any (§5.4). */
export function jumpAt(config: SnakesConfig, square: number): Jump | undefined {
  return (
    config.ladders.find(jump => jump.from === square) ??
    config.snakes.find(jump => jump.from === square)
  );
}

/** §5 */
export function apply(state: SnakesState, move: SnakesMove): Applied<SnakesState, SnakesEvent> {
  if (state.phase === 'over' || (move as { type?: unknown }).type !== 'roll') {
    throw new IllegalMoveError(
      `illegal move ${JSON.stringify(move)} for player ${state.current} in phase ${state.phase}`,
    );
  }
  const events: SnakesEvent[] = [];
  const player = state.current;
  const from = state.positions[player] ?? START;
  const [dice, rng] = rollDie(state.rng);
  events.push({ type: 'rolled', player, value: dice });
  const rolled: SnakesState = { ...state, rng };

  let target = from + dice;
  if (target > FINISH) {
    if (state.config.exactFinish) {
      events.push({ type: 'noMove', player });
      return { state: endTurn(rolled, events), events };
    }
    target = FINISH;
  }
  events.push({ type: 'moved', player, from, to: target });

  const jump = jumpAt(state.config, target);
  if (jump) {
    const type = jump.to > jump.from ? 'climbed' : 'bitten';
    events.push({ type, player, from: jump.from, to: jump.to });
    target = jump.to;
  }
  const positions = state.positions.map((position, p) => (p === player ? target : position));

  let finished = state.finished;
  if (target === FINISH) {
    finished = [...finished, player];
    events.push({ type: 'playerFinished', player, place: finished.length });
  }
  const moved: SnakesState = { ...rolled, positions, finished };

  if (isGameOver(moved)) {
    events.push({ type: 'gameOver', ranking: rankingOf(moved) });
    return { state: { ...moved, phase: 'over' }, events };
  }
  if (dice === 6 && state.config.extraTurnOnSix && !finished.includes(player)) {
    return { state: moved, events };
  }
  return { state: endTurn(moved, events), events };
}

/** §5.6 */
function isGameOver(state: SnakesState): boolean {
  const { endCondition, players } = state.config;
  return endCondition === 'firstFinisher'
    ? state.finished.length >= 1
    : state.finished.length >= players - 1;
}

/** §5.6: finishers in order, then by position descending, then player index. */
function rankingOf(state: SnakesState): number[] {
  const rest = state.positions
    .map((position, player) => ({ player, position }))
    .filter(entry => !state.finished.includes(entry.player))
    .sort((a, b) => b.position - a.position || a.player - b.player)
    .map(entry => entry.player);
  return [...state.finished, ...rest];
}

/** §6 */
function endTurn(state: SnakesState, events: SnakesEvent[]): SnakesState {
  const count = state.positions.length;
  let current = state.current;
  do {
    current = (current + 1) % count;
  } while (state.finished.includes(current) && current !== state.current);
  events.push({ type: 'turnChanged', player: current });
  return { ...state, current };
}

/** §7 */
export function isTerminal(state: SnakesState): boolean {
  return state.phase === 'over';
}

/** §7 */
export function result(state: SnakesState): SnakesResult {
  if (!isTerminal(state)) {
    throw new IllegalMoveError('the game is not over');
  }
  return { ranking: rankingOf(state) };
}

export const snakesRules: GameRules<
  SnakesConfig,
  SnakesState,
  SnakesMove,
  SnakesEvent,
  SnakesResult
> = {
  id: 'snakes',
  initialState,
  legalMoves,
  apply,
  isTerminal,
  result,
};
