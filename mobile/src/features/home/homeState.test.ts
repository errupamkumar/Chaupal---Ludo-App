import { dayKey, WELCOME_MS, WELCOME_SHORT_MS, welcomeMs } from './welcome';
import { homeButton, winsToNextLevel } from './homeState';

describe('Home: the wide button under the question', () => {
  it('teaches a brand-new player first', () => {
    expect(homeButton({ unfinished: false, played: 0 })).toBe('learn');
  });

  it('offers to continue a game left unfinished, even before the first finished match', () => {
    expect(homeButton({ unfinished: true, played: 0 })).toBe('continue');
    expect(homeButton({ unfinished: true, played: 7 })).toBe('continue');
  });

  it('offers to play again once a match has ended and nothing is waiting', () => {
    expect(homeButton({ unfinished: false, played: 1 })).toBe('playAgain');
  });
});

describe('Home: wins to the next level', () => {
  it('counts the wins still needed', () => {
    // Level 2 starts at 100 XP; a win is worth 30.
    expect(winsToNextLevel(0)).toBe(4);
    expect(winsToNextLevel(90)).toBe(1);
    expect(winsToNextLevel(100)).toBe(7);
  });
});

describe('Welcome: how long it stays', () => {
  it('stays 4 s on the first launch of the day and 2 s on later launches', () => {
    expect(welcomeMs(null, '2026-12-13')).toBe(WELCOME_MS);
    expect(welcomeMs('2026-12-12', '2026-12-13')).toBe(4000);
    expect(welcomeMs('2026-12-13', '2026-12-13')).toBe(WELCOME_SHORT_MS);
    expect(WELCOME_SHORT_MS).toBe(2000);
  });

  it('names the day by the phone clock', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
