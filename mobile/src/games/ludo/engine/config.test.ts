import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import { InvalidConfigError, validateConfig } from './config';
import type { LudoConfig } from './types';

const presets = readSpecJson<Record<string, LudoConfig>>(
  'ludo',
  'presets.json',
);
const quick = presets.quick as LudoConfig;

describe('FR-03 Ludo house-rule validation (house-rules.schema.json)', () => {
  it.each(Object.keys(presets))('accepts the shared preset "%s"', name => {
    expect(() => validateConfig(presets[name])).not.toThrow();
  });

  it.each<[string, unknown]>([
    ['a non-object', 42],
    ['null', null],
    ['an array', []],
    ['an unknown key', { ...quick, blocks: true }],
    ['a missing key', { ...quick, endCondition: undefined }],
    ['1 player', { ...quick, players: 1 }],
    ['5 players', { ...quick, players: 5 }],
    ['0 tokens', { ...quick, tokensPerPlayer: 0 }],
    ['fractional tokens', { ...quick, tokensPerPlayer: 2.5 }],
    ['empty entry rolls', { ...quick, entryRolls: [] }],
    ['entry roll 7', { ...quick, entryRolls: [7] }],
    ['duplicate entry rolls', { ...quick, entryRolls: [6, 6] }],
    ['non-boolean extraTurnOnSix', { ...quick, extraTurnOnSix: 'yes' }],
    ['forfeit after 7 sixes', { ...quick, forfeitAfterConsecutiveSixes: 7 }],
    ['safe square 52', { ...quick, safeSquares: [52] }],
    ['unknown end condition', { ...quick, endCondition: 'never' }],
    [
      'an unwinnable game: entry only on six but every six forfeits',
      {
        ...quick,
        entryRolls: [6],
        forfeitAfterConsecutiveSixes: 1,
      },
    ],
  ])('rejects %s', (_, config) => {
    expect(() => validateConfig(config)).toThrow(InvalidConfigError);
  });
});
