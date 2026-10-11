import { readSpecJson, listSpecFiles } from '../../core/rulesSpec.test-helpers';
import { IllegalMoveError } from '../../core/types';
import { InvalidSnakesConfigError, validateSnakesConfig } from './config';
import { apply, initialState, legalMoves } from './snakes';
import type { SnakesConfig, SnakesMove, SnakesState } from './types';

type Step =
  | { move: SnakesMove; events: unknown[] }
  | { move: unknown; illegal: true }
  | { legal: { player: number; moves: SnakesMove[] } };

interface Fixture {
  id: string;
  preset: string;
  overrides?: Partial<SnakesConfig>;
  seed: string;
  setup?: Partial<Pick<SnakesState, 'positions' | 'current' | 'finished' | 'phase'>>;
  steps: Step[];
  expect: Partial<SnakesState>;
}

const presets = readSpecJson<Record<string, SnakesConfig>>('snakes', 'presets.json');
const fixtures = listSpecFiles('snakes', 'fixtures').map(name =>
  readSpecJson<Fixture>('snakes', 'fixtures', name),
);
const invalid = readSpecJson<{ cases: { name: string; config: unknown }[] }>(
  'snakes',
  'invalid-configs.json',
);

function startState(fixture: Fixture): SnakesState {
  const preset = presets[fixture.preset];
  if (!preset) {
    throw new Error(`unknown preset ${fixture.preset}`);
  }
  return { ...initialState({ ...preset, ...fixture.overrides }, fixture.seed), ...fixture.setup };
}

describe('FR-05 Snakes & Ladders conformance with rules-spec/snakes/fixtures', () => {
  it('has fixtures to run', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(18);
  });

  it.each(fixtures.map(f => [f.id, f] as const))('%s', (_, fixture) => {
    let state = startState(fixture);
    fixture.steps.forEach((step, index) => {
      const where = `${fixture.id} step ${index}`;
      if ('legal' in step) {
        expect({ where, moves: legalMoves(state, step.legal.player) }).toEqual({
          where,
          moves: step.legal.moves,
        });
      } else if ('illegal' in step) {
        const before = JSON.stringify(state);
        expect(() => apply(state, step.move as SnakesMove)).toThrow(IllegalMoveError);
        expect(JSON.stringify(state)).toBe(before);
      } else {
        const result = apply(state, step.move);
        expect({ where, events: result.events }).toEqual({ where, events: step.events });
        state = result.state;
      }
    });
    expect(state).toMatchObject(fixture.expect);
  });
});

describe('FR-05 Snakes & Ladders house rules (conformance)', () => {
  it.each(Object.entries(presets))('accepts the %s board', (_, preset) => {
    expect(() => validateSnakesConfig(preset)).not.toThrow();
  });

  it.each(invalid.cases.map(c => [c.name, c.config] as const))('rejects: %s', (_, config) => {
    expect(() => validateSnakesConfig(config)).toThrow(InvalidSnakesConfigError);
  });

  it('rejects anything that is not an object', () => {
    expect(() => validateSnakesConfig(null)).toThrow(InvalidSnakesConfigError);
    expect(() => validateSnakesConfig([presets.classic])).toThrow(InvalidSnakesConfigError);
  });

  it('rejects a seed that is not 64 hex characters', () => {
    expect(() => initialState(presets.classic as SnakesConfig, 'abc')).toThrow(RangeError);
  });
});
