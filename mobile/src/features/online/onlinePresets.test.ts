import { validateConfig } from '../../games/ludo/engine/config';
import { validateSnakesConfig } from '../../games/snakes/engine/config';
import { quickMatchCapacity, quickMatchPreset, roomConfig } from './onlinePresets';

describe('FR-07 online tables and room rules', () => {
  it('names the server tables for every choice', () => {
    expect(quickMatchPreset({ game: 'ludo', variant: 'classic', players: 2 })).toBe(
      'ludo-classic-2',
    );
    expect(quickMatchPreset({ game: 'ludo', variant: 'quick', players: 4 })).toBe('ludo-quick-4');
    expect(quickMatchPreset({ game: 'ludo', variant: 'quick', players: 3 })).toBe('ludo-quick-2');
    expect(quickMatchPreset({ game: 'ludo', variant: 'team', players: 2 })).toBe('ludo-team');
    expect(quickMatchPreset({ game: 'snakes', variant: 'classic', players: 4 })).toBe('snakes-4');
    expect(quickMatchPreset({ game: 'snakes', variant: 'team', players: 2 })).toBe('snakes-2');
  });

  it('knows how many seats a table has', () => {
    expect(quickMatchCapacity({ game: 'ludo', variant: 'team', players: 2 })).toBe(4);
    expect(quickMatchCapacity({ game: 'snakes', variant: 'classic', players: 4 })).toBe(4);
    expect(quickMatchCapacity({ game: 'ludo', variant: 'classic', players: 2 })).toBe(2);
  });

  it('sends valid house rules for private rooms of 2 to 4 players', () => {
    for (const players of [2, 3, 4]) {
      expect(() =>
        validateConfig(roomConfig({ game: 'ludo', variant: 'classic', players })),
      ).not.toThrow();
      expect(() =>
        validateSnakesConfig(roomConfig({ game: 'snakes', variant: 'classic', players })),
      ).not.toThrow();
    }
    expect(roomConfig({ game: 'ludo', variant: 'team', players: 2 })).toMatchObject({
      players: 4,
      teams: true,
    });
  });
});
