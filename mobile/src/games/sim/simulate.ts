/**
 * AI-vs-AI simulation (Phase 2): plays whole games with the real engines and the real computer
 * players, checks every move and every state on the way, and collects the dice it saw. Used by
 * simulation.test.ts; nothing in the app imports it.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { chooseMoveAt, type Difficulty } from '../ludo/ai/ludoBot';
import {
  apply as applyLudo,
  globalSquare,
  initialState as ludoStart,
  isTerminal as ludoOver,
  legalMoves as ludoLegal,
  partnerOf,
  result as ludoResult,
} from '../ludo/engine/ludo';
import {
  HOME,
  LAST_TRACK_POSITION,
  YARD,
  type LudoConfig,
  type LudoEvent,
  type LudoState,
} from '../ludo/engine/types';
import {
  apply as applySnakes,
  initialState as snakesStart,
  isTerminal as snakesOver,
  jumpAt,
  legalMoves as snakesLegal,
  result as snakesResult,
} from '../snakes/engine/snakes';
import type { SnakesConfig } from '../snakes/engine/types';

/** A reproducible 64-hex seed from a label. */
export function seedFor(label: string): string {
  return bytesToHex(sha256(utf8ToBytes(label)));
}

export interface GameReport {
  readonly plies: number;
  readonly ranking: readonly number[];
  /** Every die value rolled, in order. */
  readonly dice: readonly number[];
  readonly captures: number;
  readonly forfeits: number;
  readonly noMoves: number;
  /** Problems found; empty for a correct game. */
  readonly violations: readonly string[];
}

export const MAX_LUDO_PLIES = 20_000;
export const MAX_SNAKES_PLIES = 20_000;

/** Checks the board invariants of a Ludo state; returns the problems found. */
export function ludoViolations(state: LudoState): string[] {
  const problems: string[] = [];
  const { config } = state;
  if (state.tokens.length !== config.players) {
    problems.push(`expected ${config.players} players, got ${state.tokens.length}`);
  }
  // Who stands on each shared track square. Opponents may share only a safe square
  // (release 1.0 has no blocks: landing on an opponent always captures it).
  const owners = new Map<number, Set<number>>();
  state.tokens.forEach((row, player) => {
    if (row.length !== config.tokensPerPlayer) {
      problems.push(`player ${player} has ${row.length} tokens`);
    }
    row.forEach(position => {
      if (!Number.isInteger(position) || position < YARD || position > HOME) {
        problems.push(`player ${player} token at impossible position ${position}`);
      }
      if (position >= 0 && position <= LAST_TRACK_POSITION) {
        const square = globalSquare(state.seats[player] ?? 0, position);
        const side = config.teams ? Math.min(player, partnerOf(config, player) ?? player) : player;
        owners.set(square, (owners.get(square) ?? new Set()).add(side));
      }
    });
    const allHome = row.every(p => p === HOME);
    if (allHome !== state.finished.includes(player)) {
      problems.push(`player ${player}: all-home=${allHome} but finished=${state.finished}`);
    }
  });
  owners.forEach((sides, square) => {
    if (sides.size > 1 && !config.safeSquares.includes(square)) {
      problems.push(`opponents share unsafe square ${square}`);
    }
  });
  if (new Set(state.finished).size !== state.finished.length) {
    problems.push(`a player finished twice: ${state.finished}`);
  }
  if (
    state.phase === 'move' &&
    (state.dice === null || ludoLegal(state, state.current).length === 0)
  ) {
    problems.push('move phase without a die or without a legal move');
  }
  if (state.phase !== 'over' && state.finished.includes(state.current)) {
    problems.push(`finished player ${state.current} is still taking turns`);
  }
  return problems;
}

/** One Ludo game between computer players; `levels[p]` is player p's difficulty. */
export function playLudo(
  config: LudoConfig,
  seed: string,
  levels: readonly Difficulty[],
): GameReport {
  let state = ludoStart(config, seed);
  const dice: number[] = [];
  const violations: string[] = [...ludoViolations(state)];
  let captures = 0;
  let forfeits = 0;
  let noMoves = 0;
  let plies = 0;
  let sixesInRow = 0;
  while (!ludoOver(state) && plies < MAX_LUDO_PLIES && violations.length === 0) {
    const level = levels[state.current] ?? 'medium';
    const move = chooseMoveAt(state, level);
    const legal = ludoLegal(state, state.current);
    if (!move) {
      violations.push(`no move chosen at ply ${plies}`);
      break;
    }
    if (!legal.some(m => JSON.stringify(m) === JSON.stringify(move))) {
      violations.push(`illegal move ${JSON.stringify(move)} at ply ${plies}`);
      break;
    }
    const roller = state.current;
    const { state: next, events } = applyLudo(state, move);
    for (const event of events as LudoEvent[]) {
      if (event.type === 'rolled') {
        dice.push(event.value);
        sixesInRow = event.value === 6 ? sixesInRow + 1 : 0;
        if (sixesInRow === 3 && !events.some(e => e.type === 'forfeited')) {
          violations.push(`third six in a row was not forfeited at ply ${plies}`);
        }
      }
      if (event.type === 'captured') {
        captures += 1;
        if (config.safeSquares.includes(squareOfCapture(state, event.by, next))) {
          violations.push(`capture on a safe square at ply ${plies}`);
        }
      }
      if (event.type === 'forfeited') {
        forfeits += 1;
      }
      if (event.type === 'noMove') {
        noMoves += 1;
      }
    }
    if (next.current !== roller) {
      sixesInRow = 0;
    }
    state = next;
    plies += 1;
    violations.push(...ludoViolations(state));
  }
  if (!ludoOver(state) && violations.length === 0) {
    violations.push(`game did not end within ${MAX_LUDO_PLIES} plies`);
  }
  const ranking = ludoOver(state) ? ludoResult(state).ranking : [];
  return { plies, ranking, dice, captures, forfeits, noMoves, violations };
}

/** The global square the capturing token landed on. */
function squareOfCapture(before: LudoState, mover: number, after: LudoState): number {
  const was = before.tokens[mover] ?? [];
  const now = after.tokens[mover] ?? [];
  const moved = now.findIndex((p, i) => p !== was[i]);
  const position = now[moved] ?? 0;
  return globalSquare(after.seats[mover] ?? 0, position);
}

/** One Snakes & Ladders game; every player just rolls, so there is no AI to choose. */
export function playSnakes(config: SnakesConfig, seed: string): GameReport {
  let state = snakesStart(config, seed);
  const dice: number[] = [];
  const violations: string[] = [];
  let plies = 0;
  while (!snakesOver(state) && plies < MAX_SNAKES_PLIES) {
    const legal = snakesLegal(state, state.current);
    if (legal.length !== 1 || legal[0]?.type !== 'roll') {
      violations.push(`expected exactly one roll move at ply ${plies}`);
      break;
    }
    const { state: next, events } = applySnakes(state, { type: 'roll' });
    for (const event of events) {
      if (event.type === 'rolled') {
        dice.push(event.value);
      }
    }
    next.positions.forEach((square, player) => {
      if (!Number.isInteger(square) || square < 0 || square > 100) {
        violations.push(`player ${player} on impossible square ${square}`);
      }
      if (square > 0 && jumpAt(config, square)) {
        violations.push(`player ${player} rests on the start of a snake or ladder (${square})`);
      }
    });
    state = next;
    plies += 1;
  }
  if (!snakesOver(state)) {
    violations.push(`game did not end within ${MAX_SNAKES_PLIES} plies`);
  }
  const ranking = snakesOver(state) ? snakesResult(state).ranking : [];
  return { plies, ranking, dice, captures: 0, forfeits: 0, noMoves: 0, violations };
}

/**
 * Pearson's chi-square statistic of observed counts against equal expected counts.
 * For a fair die (5 degrees of freedom) values above 20.52 happen with probability 0.1 %.
 */
export function chiSquareUniform(counts: readonly number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  const expected = total / counts.length;
  return counts.reduce((sum, observed) => sum + (observed - expected) ** 2 / expected, 0);
}

/** Counts of die faces 1..6 (index 0 is face 1). */
export function faceCounts(dice: readonly number[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const value of dice) {
    counts[value - 1] = (counts[value - 1] ?? 0) + 1;
  }
  return counts;
}
