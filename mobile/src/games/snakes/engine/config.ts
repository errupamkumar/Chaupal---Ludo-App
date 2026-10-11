/**
 * Validates Snakes & Ladders house rules against rules-spec/snakes/house-rules.schema.json and the
 * cross-field rules of RULES.md §2. Hand-written to keep a JSON Schema library out of the bundle;
 * config.test.ts checks it against the shared presets and invalid-configs.json.
 */
import { MAX_JUMPS, type Jump, type SnakesConfig } from './types';

export class InvalidSnakesConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidSnakesConfigError';
  }
}

const KEYS: readonly (keyof SnakesConfig)[] = [
  'players',
  'ladders',
  'snakes',
  'exactFinish',
  'extraTurnOnSix',
  'endCondition',
];

function isIntIn(value: unknown, min: number, max: number): boolean {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}

function isJump(value: unknown): value is Jump {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const keys = Object.keys(value);
  return (
    keys.length === 2 &&
    keys.includes('from') &&
    keys.includes('to') &&
    Number.isInteger((value as Jump).from) &&
    Number.isInteger((value as Jump).to)
  );
}

function isJumpList(value: unknown, valid: (jump: Jump) => boolean): boolean {
  return Array.isArray(value) && value.every(item => isJump(item) && valid(item));
}

const RULES: Record<keyof SnakesConfig, (value: unknown) => boolean> = {
  players: v => isIntIn(v, 2, 4),
  ladders: v => isJumpList(v, j => isIntIn(j.from, 1, 99) && isIntIn(j.to, j.from + 1, 100)),
  snakes: v => isJumpList(v, j => isIntIn(j.from, 2, 99) && isIntIn(j.to, 1, j.from - 1)),
  exactFinish: v => typeof v === 'boolean',
  extraTurnOnSix: v => typeof v === 'boolean',
  endCondition: v => v === 'firstFinisher' || v === 'allButOne',
};

export function validateSnakesConfig(config: unknown): asserts config is SnakesConfig {
  if (typeof config !== 'object' || config === null || Array.isArray(config)) {
    throw new InvalidSnakesConfigError('config must be an object');
  }
  const record = config as Record<string, unknown>;
  const unknownKey = Object.keys(record).find(key => !(KEYS as readonly string[]).includes(key));
  if (unknownKey !== undefined) {
    throw new InvalidSnakesConfigError(`unknown house rule "${unknownKey}"`);
  }
  for (const key of KEYS) {
    if (!(key in record)) {
      throw new InvalidSnakesConfigError(`missing house rule "${key}"`);
    }
    if (!RULES[key](record[key])) {
      throw new InvalidSnakesConfigError(`invalid value for "${key}"`);
    }
  }
  const valid = record as unknown as SnakesConfig;
  const jumps = [...valid.ladders, ...valid.snakes];
  if (jumps.length > MAX_JUMPS) {
    throw new InvalidSnakesConfigError(`at most ${MAX_JUMPS} snakes and ladders`);
  }
  const starts = new Set(jumps.map(jump => jump.from));
  if (starts.size !== jumps.length) {
    throw new InvalidSnakesConfigError('two snakes or ladders start on the same square');
  }
  if (jumps.some(jump => starts.has(jump.to))) {
    throw new InvalidSnakesConfigError('a snake or ladder ends where another one starts');
  }
}
