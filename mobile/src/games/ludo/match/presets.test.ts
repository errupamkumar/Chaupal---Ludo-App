import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import { validateConfig } from '../engine/config';
import type { LudoConfig } from '../engine/types';
import { CLASSIC_CONFIG, CLASSIC_VS_COMPUTER, QUICK_CONFIG, QUICK_VS_COMPUTER } from './presets';

const shared = readSpecJson<Record<string, LudoConfig>>('ludo', 'presets.json');

describe('FR-06 offline match presets', () => {
  it('match the shared presets in rules-spec', () => {
    expect(QUICK_CONFIG).toEqual(shared.quick);
    expect(CLASSIC_CONFIG).toEqual(shared.classic);
  });

  it('are valid house rules with one controller per player', () => {
    for (const setup of [QUICK_VS_COMPUTER, CLASSIC_VS_COMPUTER]) {
      expect(() => validateConfig(setup.config)).not.toThrow();
      expect(setup.controllers).toHaveLength(setup.config.players);
      expect(setup.controllers[0]).toBe('human');
    }
  });
});
