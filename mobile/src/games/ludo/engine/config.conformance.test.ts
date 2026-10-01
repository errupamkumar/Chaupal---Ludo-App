import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import { InvalidConfigError, validateConfig } from './config';

const { cases } = readSpecJson<{ cases: { name: string; config: unknown }[] }>(
  'ludo',
  'invalid-configs.json',
);

describe('FR-03 shared invalid house rules (rules-spec/ludo/invalid-configs.json)', () => {
  it.each(cases.map(c => [c.name, c.config] as const))('rejects %s', (_, config) => {
    expect(() => validateConfig(config)).toThrow(InvalidConfigError);
  });
});
