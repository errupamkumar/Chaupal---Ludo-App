import {
  initialProfile,
  levelOf,
  levelProgress,
  matchRecorded,
  profileEdited,
  profileReducer,
  restoreProfile,
  XP,
  xpForLevel,
} from './profileSlice';

describe('Player profile and offline statistics', () => {
  it('edits the name (cleaned) and avatar (only from the offered set)', () => {
    let profile = profileReducer(
      initialProfile,
      profileEdited({ name: '  Babu  lal ', avatar: '👴' }),
    );
    expect(profile.name).toBe('Babu lal');
    expect(profile.avatar).toBe('👴');
    profile = profileReducer(profile, profileEdited({ name: 'Babulal', avatar: '💣' }));
    expect(profile.avatar).toBe('👴');
  });

  it('records a finished match once, with XP for a win or a finish', () => {
    let profile = profileReducer(
      initialProfile,
      matchRecorded({ game: 'ludo', matchKey: 'a', won: true }),
    );
    profile = profileReducer(profile, matchRecorded({ game: 'ludo', matchKey: 'a', won: true }));
    expect(profile.stats.ludo).toEqual({ played: 1, won: 1 });
    expect(profile.xp).toBe(XP.win);

    profile = profileReducer(profile, matchRecorded({ game: 'snakes', matchKey: 'b', won: false }));
    expect(profile.stats.snakes).toEqual({ played: 1, won: 0 });
    expect(profile.xp).toBe(XP.win + XP.finish);
  });

  it('turns XP into levels with growing steps', () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(99)).toBe(1);
    expect(levelOf(100)).toBe(2);
    expect(levelOf(299)).toBe(2);
    expect(levelOf(300)).toBe(3);
    expect(xpForLevel(3)).toBe(300);
    expect(levelProgress(200)).toBeCloseTo(0.5);
    expect(levelOf(-5)).toBe(1);
  });

  it('restores a saved profile and repairs damaged fields', () => {
    const saved = {
      name: 'Sunita',
      avatar: '🧕',
      stats: { ludo: { played: 3, won: 1 }, snakes: { played: 1, won: 5 } },
      xp: 70,
      lastRecorded: 'seed',
    };
    const restored = restoreProfile(saved);
    expect(restored.name).toBe('Sunita');
    expect(restored.stats.ludo).toEqual({ played: 3, won: 1 });
    expect(restored.stats.snakes).toEqual({ played: 0, won: 0 }); // won > played is impossible
    expect(restored.xp).toBe(70);

    const damaged = restoreProfile({ name: 'x'.repeat(50), avatar: '💣', xp: -3 });
    expect(damaged.name).toBe('');
    expect(damaged.avatar).toBe(initialProfile.avatar);
    expect(damaged.xp).toBe(0);
    expect(restoreProfile('nonsense')).toEqual(initialProfile);
  });
});
