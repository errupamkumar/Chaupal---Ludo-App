import fc from 'fast-check';
import { uniform, type RngState } from '../../core/rng';
import { IllegalMoveError } from '../../core/types';
import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import { apply, initialState, isTerminal, legalMoves, result } from './ludo';
import { HOME, YARD, type LudoConfig, type LudoMove, type LudoState } from './types';

const presets = readSpecJson<Record<string, LudoConfig>>('ludo', 'presets.json');

const configArb: fc.Arbitrary<LudoConfig> = fc
  .record({
    players: fc.integer({ min: 2, max: 4 }),
    tokensPerPlayer: fc.integer({ min: 1, max: 4 }),
    entryRolls: fc.uniqueArray(fc.integer({ min: 1, max: 6 }), {
      minLength: 1,
      maxLength: 3,
    }),
    extraTurnOnSix: fc.boolean(),
    forfeitAfterConsecutiveSixes: fc.integer({ min: 0, max: 3 }),
    extraTurnOnCapture: fc.boolean(),
    extraTurnOnHome: fc.boolean(),
    safeSquares: fc.uniqueArray(fc.integer({ min: 0, max: 51 }), {
      maxLength: 8,
    }),
    endCondition: fc.constantFrom('firstFinisher' as const, 'allButOne' as const),
    teams: fc.boolean(),
  })
  .map(c => (c.teams ? { ...c, players: 4 } : c))
  .filter(c => !(c.forfeitAfterConsecutiveSixes === 1 && c.entryRolls.every(r => r === 6)));

const seedArb = fc
  .uint8Array({ minLength: 32, maxLength: 32 })
  .map(bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''));

const MAX_PLIES = 20_000;

/** Plays a whole game, choosing among legal moves with a separate policy RNG. */
function playOut(config: LudoConfig, seed: string, policySeed: string) {
  let state = initialState(config, seed);
  let policy: RngState = { seed: policySeed, counter: 0 };
  const moves: LudoMove[] = [];
  const states: LudoState[] = [state];
  while (!isTerminal(state) && moves.length < MAX_PLIES) {
    const legal = legalMoves(state, state.current);
    const [index, nextPolicy] = uniform(policy, legal.length);
    policy = nextPolicy;
    const move = legal[index] as LudoMove;
    state = apply(state, move).state;
    moves.push(move);
    states.push(state);
  }
  return { state, moves, states };
}

function expectValidState(s: LudoState, config: LudoConfig): void {
  expect(s.tokens).toHaveLength(config.players);
  for (const row of s.tokens) {
    expect(row).toHaveLength(config.tokensPerPlayer);
    for (const pos of row) {
      expect(pos).toBeGreaterThanOrEqual(YARD);
      expect(pos).toBeLessThanOrEqual(HOME);
    }
  }
  if (s.phase !== 'over') {
    expect(s.finished).not.toContain(s.current);
  }
  if (s.phase === 'move') {
    expect(s.dice).not.toBeNull();
    expect(legalMoves(s, s.current).length).toBeGreaterThan(0);
  }
}

describe('FR-03 Ludo engine properties (random legal games)', () => {
  it('every game ends, and positions, phases and turns stay valid throughout', () => {
    fc.assert(
      fc.property(configArb, seedArb, seedArb, (config, seed, policySeed) => {
        const { state, states } = playOut(config, seed, policySeed);
        expect(isTerminal(state)).toBe(true);
        states.forEach(s => expectValidState(s, config));
        const ranking = [...result(state).ranking].sort((a, b) => a - b);
        expect(ranking).toEqual(Array.from({ length: config.players }, (_, i) => i));
      }),
      { numRuns: 100 },
    );
  });

  it('replaying the same moves from the same seed reproduces the final state (replay/audit)', () => {
    fc.assert(
      fc.property(configArb, seedArb, seedArb, (config, seed, policySeed) => {
        const { moves, state } = playOut(config, seed, policySeed);
        let replay = initialState(config, seed);
        for (const move of moves) {
          replay = apply(replay, move).state;
        }
        expect(replay).toEqual(state);
      }),
      { numRuns: 50 },
    );
  });

  it('only the current player has legal moves (CR-8)', () => {
    fc.assert(
      fc.property(seedArb, seedArb, (seed, policySeed) => {
        const { states } = playOut(presets.classic as LudoConfig, seed, policySeed);
        for (const s of states) {
          for (let player = 0; player < s.tokens.length; player++) {
            if (player !== s.current) {
              expect(legalMoves(s, player)).toEqual([]);
            }
          }
        }
      }),
      { numRuns: 30 },
    );
  });

  it('team play: partners never capture each other and the winning pair ranks first', () => {
    fc.assert(
      fc.property(seedArb, seedArb, (seed, policySeed) => {
        const team = presets.team as LudoConfig;
        let state = initialState(team, seed);
        let policy: RngState = { seed: policySeed, counter: 0 };
        while (!isTerminal(state)) {
          const legal = legalMoves(state, state.current);
          const [index, next] = uniform(policy, legal.length);
          policy = next;
          const { state: after, events } = apply(state, legal[index] as LudoMove);
          for (const event of events) {
            if (event.type === 'captured') {
              expect((event.by + 2) % 4).not.toBe(event.player);
            }
          }
          state = after;
        }
        const [first, second] = result(state).ranking;
        expect(((first ?? 0) + 2) % 4).toBe(second);
        expect(state.finished).toEqual(expect.arrayContaining([first, second]));
      }),
      { numRuns: 30 },
    );
  });

  it('rejects any move outside legalMoves without changing the state', () => {
    fc.assert(
      fc.property(seedArb, fc.integer({ min: -2, max: 6 }), (seed, token) => {
        const state = initialState(presets.quick as LudoConfig, seed);
        const snapshot = JSON.stringify(state);
        expect(() => apply(state, { type: 'move', token })).toThrow(IllegalMoveError);
        expect(JSON.stringify(state)).toBe(snapshot);
      }),
      { numRuns: 50 },
    );
  });
});
