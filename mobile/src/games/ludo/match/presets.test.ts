import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import { validateConfig } from '../engine/config';
import type { LudoConfig } from '../engine/types';
import {
  buildLudoSetup,
  CLASSIC_CONFIG,
  CLASSIC_VS_COMPUTER,
  colorOffsetFor,
  ludoConfigFor,
  LUDO_VARIANTS,
  QUICK_CONFIG,
  QUICK_VS_COMPUTER,
  TEAM_CONFIG,
} from './presets';

const shared = readSpecJson<Record<string, LudoConfig>>('ludo', 'presets.json');
const me = { name: 'Ramesh', avatar: '👳‍♂️' };

describe('FR-06 offline match presets', () => {
  it('match the shared presets in rules-spec', () => {
    expect(QUICK_CONFIG).toEqual(shared.quick);
    expect(CLASSIC_CONFIG).toEqual(shared.classic);
    expect(TEAM_CONFIG).toEqual(shared.team);
  });

  it('are valid house rules with one controller per player', () => {
    for (const setup of [QUICK_VS_COMPUTER, CLASSIC_VS_COMPUTER]) {
      expect(() => validateConfig(setup.config)).not.toThrow();
      expect(setup.controllers).toHaveLength(setup.config.players);
      expect(setup.controllers[0]).toBe('human');
    }
  });

  it.each(LUDO_VARIANTS)('builds valid house rules for %s with 2, 3 and 4 players', variant => {
    for (const players of [2, 3, 4]) {
      const config = ludoConfigFor(variant, players);
      expect(() => validateConfig(config)).not.toThrow();
      expect(config.players).toBe(variant === 'team' ? 4 : players);
    }
  });
});

describe('FR-06 match setup', () => {
  it('vs computer: the owner plays seat 0, the computer the rest at the chosen level', () => {
    const setup = buildLudoSetup({
      variant: 'classic',
      players: 3,
      mode: 'computer',
      difficulty: 'hard',
      color: 'green',
      me,
    });
    expect(setup.controllers).toEqual(['human', 'bot', 'bot']);
    expect(setup.players?.[0]).toEqual({ controller: 'human', ...me });
    expect(setup.players?.[1]).toEqual({ controller: 'bot', name: '', avatar: '🤖' });
    expect(setup.difficulty).toBe('hard');
    expect(setup.colorOffset).toBe(1);
  });

  it('pass-and-play: every seat is a human with the names typed in', () => {
    const setup = buildLudoSetup({
      variant: 'team',
      players: 2,
      mode: 'local',
      difficulty: 'easy',
      color: 'red',
      me,
      friends: [{ name: 'Sunita', avatar: '🧕' }],
    });
    expect(setup.config.teams).toBe(true);
    expect(setup.controllers).toEqual(['human', 'human', 'human', 'human']);
    expect(setup.players?.[1]).toEqual({ controller: 'human', name: 'Sunita', avatar: '🧕' });
    expect(setup.players?.[2]?.name).toBe('');
    expect(setup.mode).toBe('local');
  });

  it('maps colours to a seat rotation', () => {
    expect(colorOffsetFor('red')).toBe(0);
    expect(colorOffsetFor('blue')).toBe(3);
  });
});
