/**
 * Validates Ludo house rules against the constraints of rules-spec/ludo/house-rules.schema.json.
 * Hand-written to keep a JSON Schema library out of the app bundle; config.test.ts checks that it
 * accepts the shared presets and rejects what the schema rejects.
 */
import type { LudoConfig } from './types';

export class InvalidConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidConfigError';
  }
}

const KEYS: readonly (keyof LudoConfig)[] = [
  'players',
  'tokensPerPlayer',
  'entryRolls',
  'extraTurnOnSix',
  'forfeitAfterConsecutiveSixes',
  'extraTurnOnCapture',
  'extraTurnOnHome',
  'safeSquares',
  'endCondition',
  'teams',
];

function isIntIn(value: unknown, min: number, max: number): boolean {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}

function isUniqueIntArray(value: unknown, min: number, max: number): boolean {
  return (
    Array.isArray(value) &&
    value.every(item => isIntIn(item, min, max)) &&
    new Set(value).size === value.length
  );
}

const RULES: Record<keyof LudoConfig, (value: unknown) => boolean> = {
  players: v => isIntIn(v, 2, 4),
  tokensPerPlayer: v => isIntIn(v, 1, 4),
  entryRolls: v => isUniqueIntArray(v, 1, 6) && (v as unknown[]).length > 0,
  extraTurnOnSix: v => typeof v === 'boolean',
  forfeitAfterConsecutiveSixes: v => isIntIn(v, 0, 6),
  extraTurnOnCapture: v => typeof v === 'boolean',
  extraTurnOnHome: v => typeof v === 'boolean',
  safeSquares: v => isUniqueIntArray(v, 0, 51),
  endCondition: v => v === 'firstFinisher' || v === 'allButOne',
  teams: v => typeof v === 'boolean',
};

export function validateConfig(config: unknown): asserts config is LudoConfig {
  if (typeof config !== 'object' || config === null || Array.isArray(config)) {
    throw new InvalidConfigError('config must be an object');
  }
  const record = config as Record<string, unknown>;
  const unknownKey = Object.keys(record).find(key => !(KEYS as readonly string[]).includes(key));
  if (unknownKey !== undefined) {
    throw new InvalidConfigError(`unknown house rule "${unknownKey}"`);
  }
  for (const key of KEYS) {
    if (!(key in record)) {
      throw new InvalidConfigError(`missing house rule "${key}"`);
    }
    if (!RULES[key](record[key])) {
      throw new InvalidConfigError(`invalid value for "${key}": ${JSON.stringify(record[key])}`);
    }
  }
  const valid = record as unknown as LudoConfig;
  if (valid.forfeitAfterConsecutiveSixes === 1 && valid.entryRolls.every(roll => roll === 6)) {
    throw new InvalidConfigError(
      'when every six forfeits the turn, entryRolls needs a value other than 6',
    );
  }
  if (valid.teams && valid.players !== 4) {
    throw new InvalidConfigError('team play needs 4 players');
  }
}
