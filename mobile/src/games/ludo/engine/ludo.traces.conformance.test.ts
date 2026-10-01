/**
 * Cross-engine differential traces (ADR-0007). Each file in rules-spec/ludo/traces records a full
 * random game played by this engine: config, seed, moves and the events of every move. The Java
 * engine replays the same files and must produce identical events. Regenerate with:
 *   GENERATE_LUDO_TRACES=1 npx jest ludo.traces
 */
import { createHash } from 'crypto';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { uniform, type RngState } from '../../core/rng';
import {
  listSpecFiles,
  readSpecJson,
  RULES_SPEC_DIR,
} from '../../core/rulesSpec.test-helpers';
import { apply, initialState, isTerminal, legalMoves } from './ludo';
import type { LudoConfig, LudoEvent, LudoMove } from './types';

interface Trace {
  id: string;
  config: LudoConfig;
  seed: string;
  moves: LudoMove[];
  events: LudoEvent[][];
}

const presets = readSpecJson<Record<string, LudoConfig>>(
  'ludo',
  'presets.json',
);
const sha = (text: string) => createHash('sha256').update(text).digest('hex');

function record(id: string, config: LudoConfig): Trace {
  const seed = sha(`trace-seed-${id}`);
  let policy: RngState = { seed: sha(`trace-policy-${id}`), counter: 0 };
  let state = initialState(config, seed);
  const moves: LudoMove[] = [];
  const events: LudoEvent[][] = [];
  while (!isTerminal(state)) {
    const legal = legalMoves(state, state.current);
    const [index, next] = uniform(policy, legal.length);
    policy = next;
    const move = legal[index] as LudoMove;
    const applied = apply(state, move);
    moves.push(move);
    events.push(applied.events);
    state = applied.state;
  }
  return { id, config, seed, moves, events };
}

function plannedTraces(): Trace[] {
  const quick = presets.quick as LudoConfig;
  const classic = presets.classic as LudoConfig;
  const variants: [string, LudoConfig][] = [
    ['quick', quick],
    ['classic', classic],
    ['three-players', { ...classic, players: 3 }],
    ['entry-one-or-six', { ...quick, entryRolls: [1, 6] }],
    ['no-safe-squares', { ...classic, safeSquares: [] }],
    [
      'no-extra-turns',
      {
        ...quick,
        extraTurnOnSix: false,
        extraTurnOnCapture: false,
        extraTurnOnHome: false,
      },
    ],
  ];
  return variants.flatMap(([name, config]) =>
    [1, 2, 3].map(n => record(`trace-${name}-${n}`, config)),
  );
}

const TRACE_DIR = join(RULES_SPEC_DIR, 'ludo', 'traces');

if (process.env.GENERATE_LUDO_TRACES === '1') {
  mkdirSync(TRACE_DIR, { recursive: true });
  for (const trace of plannedTraces()) {
    writeFileSync(
      join(TRACE_DIR, `${trace.id}.json`),
      JSON.stringify(trace) + '\n',
    );
  }
}

const traces = listSpecFiles('ludo', 'traces').map(name =>
  readSpecJson<Trace>('ludo', 'traces', name),
);

describe('FR-03 Ludo differential traces (conformance)', () => {
  it('has traces to replay', () => {
    expect(traces.length).toBeGreaterThanOrEqual(18);
  });

  it.each(traces.map(t => [t.id, t] as const))(
    '%s replays identically',
    (_, trace) => {
      let state = initialState(trace.config, trace.seed);
      trace.moves.forEach((move, i) => {
        const applied = apply(state, move);
        expect(applied.events).toEqual(trace.events[i]);
        state = applied.state;
      });
      expect(isTerminal(state)).toBe(true);
    },
  );
});
