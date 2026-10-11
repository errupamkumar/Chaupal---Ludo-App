import fc from 'fast-check';
import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import { IllegalMoveError } from '../../core/types';
import { apply, initialState, isTerminal, legalMoves, result } from './snakes';
import { FINISH, START, type SnakesConfig, type SnakesState } from './types';

const presets = readSpecJson<Record<string, SnakesConfig>>('snakes', 'presets.json');

const configArb: fc.Arbitrary<SnakesConfig> = fc
  .record({
    board: fc.constantFrom(...Object.values(presets)),
    players: fc.integer({ min: 2, max: 4 }),
    exactFinish: fc.boolean(),
    extraTurnOnSix: fc.boolean(),
    endCondition: fc.constantFrom('firstFinisher' as const, 'allButOne' as const),
  })
  .map(({ board, ...rules }) => ({ ...board, ...rules }));

const seedArb = fc
  .uint8Array({ minLength: 32, maxLength: 32 })
  .map(bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''));

const MAX_PLIES = 50_000;

function playOut(config: SnakesConfig, seed: string): SnakesState[] {
  let state = initialState(config, seed);
  const states = [state];
  while (!isTerminal(state) && states.length < MAX_PLIES) {
    state = apply(state, { type: 'roll' }).state;
    states.push(state);
  }
  return states;
}

describe('FR-05 Snakes & Ladders engine properties (random games)', () => {
  it('every game ends with valid positions and a complete ranking', () => {
    fc.assert(
      fc.property(configArb, seedArb, (config, seed) => {
        const states = playOut(config, seed);
        const last = states[states.length - 1] as SnakesState;
        expect(isTerminal(last)).toBe(true);
        for (const s of states) {
          for (const position of s.positions) {
            expect(position).toBeGreaterThanOrEqual(START);
            expect(position).toBeLessThanOrEqual(FINISH);
          }
          if (!isTerminal(s)) {
            expect(s.finished).not.toContain(s.current);
          }
        }
        const ranking = [...result(last).ranking].sort((a, b) => a - b);
        expect(ranking).toEqual(Array.from({ length: config.players }, (_, i) => i));
      }),
      { numRuns: 100 },
    );
  });

  it('no token ever rests on the start of a snake or ladder', () => {
    fc.assert(
      fc.property(configArb, seedArb, (config, seed) => {
        const starts = new Set([...config.ladders, ...config.snakes].map(j => j.from));
        for (const s of playOut(config, seed)) {
          s.positions.forEach(position => expect(starts.has(position)).toBe(false));
        }
      }),
      { numRuns: 50 },
    );
  });

  it('only the current player may roll, and nobody after the game is over', () => {
    fc.assert(
      fc.property(configArb, seedArb, (config, seed) => {
        for (const s of playOut(config, seed)) {
          for (let player = 0; player < config.players; player++) {
            const expected = !isTerminal(s) && player === s.current ? 1 : 0;
            expect(legalMoves(s, player)).toHaveLength(expected);
          }
        }
        const last = playOut(config, seed).pop() as SnakesState;
        expect(() => apply(last, { type: 'roll' })).toThrow(IllegalMoveError);
      }),
      { numRuns: 30 },
    );
  });

  it('result is only available once the game is over', () => {
    expect(() => result(initialState(presets.classic as SnakesConfig, 'a'.repeat(64)))).toThrow(
      IllegalMoveError,
    );
  });
});
