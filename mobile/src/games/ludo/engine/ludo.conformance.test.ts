import { readSpecJson, listSpecFiles } from '../../core/rulesSpec.test-helpers';
import { apply, initialState, legalMoves } from './ludo';
import { IllegalMoveError } from '../../core/types';
import type { LudoConfig, LudoMove, LudoState } from './types';

type Step =
  | { move: LudoMove; events: unknown[] }
  | { move: unknown; illegal: true }
  | { legal: { player: number; moves: LudoMove[] } };

interface Fixture {
  id: string;
  description: string;
  preset: string;
  overrides?: Partial<LudoConfig>;
  seed: string;
  setup?: Partial<
    Pick<LudoState, 'tokens' | 'current' | 'finished' | 'sixesInRow'>
  >;
  steps: Step[];
  expect: Partial<LudoState>;
}

const presets = readSpecJson<Record<string, LudoConfig>>(
  'ludo',
  'presets.json',
);
const fixtures = listSpecFiles('ludo', 'fixtures').map(name =>
  readSpecJson<Fixture>('ludo', 'fixtures', name),
);

function startState(fixture: Fixture): LudoState {
  const preset = presets[fixture.preset];
  if (!preset) {
    throw new Error(`unknown preset ${fixture.preset}`);
  }
  const state = initialState({ ...preset, ...fixture.overrides }, fixture.seed);
  return { ...state, ...fixture.setup };
}

describe('FR-03 Ludo conformance with rules-spec/ludo/fixtures', () => {
  it('has fixtures to run', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(25);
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
        expect(() => apply(state, step.move as LudoMove)).toThrow(
          IllegalMoveError,
        );
      } else {
        const result = apply(state, step.move);
        expect({ where, events: result.events }).toEqual({
          where,
          events: step.events,
        });
        state = result.state;
      }
    });
    expect(state).toMatchObject(fixture.expect);
  });
});
