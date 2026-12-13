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
