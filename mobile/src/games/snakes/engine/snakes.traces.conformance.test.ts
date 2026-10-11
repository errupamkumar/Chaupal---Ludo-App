/**
 * Cross-engine differential traces (ADR-0007): full random games recorded by this engine, replayed
 * by the Java engine with identical events. Regenerate with:
 *   GENERATE_SNAKES_TRACES=1 npx jest snakes.traces
 */
import { createHash } from 'crypto';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { listSpecFiles, readSpecJson, RULES_SPEC_DIR } from '../../core/rulesSpec.test-helpers';
import { apply, initialState, isTerminal } from './snakes';
import type { SnakesConfig, SnakesEvent, SnakesMove } from './types';

interface Trace {
  id: string;
  config: SnakesConfig;
  seed: string;
  moves: SnakesMove[];
  events: SnakesEvent[][];
}

const presets = readSpecJson<Record<string, SnakesConfig>>('snakes', 'presets.json');
const sha = (text: string) => createHash('sha256').update(text).digest('hex');

function record(id: string, config: SnakesConfig): Trace {
  const seed = sha(`trace-seed-${id}`);
  let state = initialState(config, seed);
  const moves: SnakesMove[] = [];
  const events: SnakesEvent[][] = [];
  while (!isTerminal(state)) {
    const move: SnakesMove = { type: 'roll' };
    const applied = apply(state, move);
    moves.push(move);
    events.push(applied.events);
    state = applied.state;
  }
  return { id, config, seed, moves, events };
}

function plannedTraces(): Trace[] {
  const classic = presets.classic as SnakesConfig;
  const variants: [string, SnakesConfig][] = [
    ['classic', classic],
    ['jungle-two', { ...(presets.jungle as SnakesConfig), players: 2 }],
    ['temple-all-but-one', { ...(presets.temple as SnakesConfig), endCondition: 'allButOne' }],
    ['loose-finish', { ...classic, players: 3, exactFinish: false, extraTurnOnSix: false }],
  ];
  return variants.flatMap(([name, config]) =>
    [1, 2, 3].map(n => record(`trace-${name}-${n}`, config)),
  );
}

const TRACE_DIR = join(RULES_SPEC_DIR, 'snakes', 'traces');

if (process.env.GENERATE_SNAKES_TRACES === '1') {
  mkdirSync(TRACE_DIR, { recursive: true });
  for (const trace of plannedTraces()) {
    writeFileSync(join(TRACE_DIR, `${trace.id}.json`), JSON.stringify(trace) + '\n');
  }
}

const traces = listSpecFiles('snakes', 'traces').map(name =>
  readSpecJson<Trace>('snakes', 'traces', name),
);

describe('FR-05 Snakes & Ladders differential traces (conformance)', () => {
  it('has traces to replay', () => {
    expect(traces.length).toBeGreaterThanOrEqual(12);
  });

  it.each(traces.map(t => [t.id, t] as const))('%s replays identically', (_, trace) => {
    let state = initialState(trace.config, trace.seed);
    trace.moves.forEach((move, i) => {
      const applied = apply(state, move);
      expect(applied.events).toEqual(trace.events[i]);
      state = applied.state;
    });
    expect(isTerminal(state)).toBe(true);
  });
});
