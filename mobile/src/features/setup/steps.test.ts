import { nameCount, seatCount, setupSteps, type SetupAnswers } from './steps';

const answers = (over: Partial<SetupAnswers>): SetupAnswers => ({
  game: 'ludo',
  mode: 'computer',
  variant: 'classic',
  players: 2,
  ...over,
});

describe('Game setup, one question per screen', () => {
  it('asks Ludo vs computer: how many, names, colour, level, then how long', () => {
    expect(setupSteps(answers({}))).toEqual(['players', 'names', 'color', 'level', 'length']);
    expect(nameCount(answers({ players: 4 }))).toBe(1);
  });

  it('asks Ludo with friends the same minus the computer level, with a name per person', () => {
    expect(setupSteps(answers({ mode: 'local' }))).toEqual(['players', 'names', 'color', 'length']);
    expect(nameCount(answers({ mode: 'local', players: 3 }))).toBe(3);
  });

  it('asks Team Up who plays first; it always seats four', () => {
    expect(setupSteps(answers({ variant: 'team' }))).toEqual(['who', 'names', 'color', 'level']);
    expect(setupSteps(answers({ variant: 'team', mode: 'local' }))).toEqual([
      'who',
      'names',
      'color',
    ]);
    expect(seatCount(answers({ variant: 'team', players: 2 }))).toBe(4);
    expect(nameCount(answers({ variant: 'team', mode: 'local' }))).toBe(4);
    expect(nameCount(answers({ variant: 'team' }))).toBe(1);
  });

  it('asks Snakes & Ladders who, how many, names, then the board', () => {
    expect(setupSteps(answers({ game: 'snakes' }))).toEqual(['who', 'players', 'names', 'board']);
    expect(setupSteps(answers({ game: 'snakes', mode: 'local' }))).toEqual([
      'who',
      'players',
      'names',
      'board',
    ]);
    // The "team" variant means nothing for Snakes.
    expect(seatCount(answers({ game: 'snakes', variant: 'team', players: 3 }))).toBe(3);
  });
});
