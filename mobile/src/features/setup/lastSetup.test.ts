import { configureStore } from '@reduxjs/toolkit';
import { AVATARS } from '../../games/core/players';
import { ludoMatchReducer } from '../../games/ludo/match/ludoMatchSlice';
import { snakesMatchReducer } from '../../games/snakes/match/snakesMatchSlice';
import {
  initialProfile,
  lastSetupRemembered,
  profileReducer,
  restoreProfile,
} from '../profile/profileSlice';
import { friendAvatar, restoreLastSetup, type LastSetup } from './lastSetup';
import { launchMatch } from './launchMatch';

const LUDO: LastSetup = {
  game: 'ludo',
  mode: 'computer',
  variant: 'quick',
  players: 3,
  difficulty: 'easy',
  color: 'blue',
};
const SNAKES: LastSetup = { game: 'snakes', mode: 'local', players: 2, board: 'jungle' };

describe('The last game set up (Home "Play again")', () => {
  it('is remembered with the profile and survives a restart', () => {
    const profile = profileReducer(initialProfile, lastSetupRemembered(LUDO));
    expect(profile.lastSetup).toEqual(LUDO);
    expect(restoreProfile(JSON.parse(JSON.stringify(profile))).lastSetup).toEqual(LUDO);
    expect(initialProfile.lastSetup).toBeNull();
  });

  it('drops damaged saves instead of starting a broken game', () => {
    expect(restoreLastSetup(SNAKES)).toEqual(SNAKES);
    expect(restoreLastSetup(null)).toBeNull();
    expect(restoreLastSetup({ ...LUDO, players: 9 })).toBeNull();
    expect(restoreLastSetup({ ...LUDO, color: 'pink' })).toBeNull();
    expect(restoreLastSetup({ ...SNAKES, board: 'moon' })).toBeNull();
    expect(restoreLastSetup({ ...LUDO, mode: 'online' })).toBeNull();
    // Team Up always seats four.
    expect(restoreLastSetup({ ...LUDO, variant: 'team', players: 2 })).toMatchObject({
      players: 4,
    });
  });

  it('starts the same kind of game again with a new dice seed', () => {
    const store = configureStore({
      reducer: { ludoMatch: ludoMatchReducer, snakesMatch: snakesMatchReducer },
    });
    const people = { me: { name: ' Ramesh ', avatar: '👴' }, friendNames: ['Sita'] };

    expect(launchMatch(store.dispatch, LUDO, people)).toBe('LudoGame');
    const ludo = store.getState().ludoMatch;
    expect(ludo.game?.config.players).toBe(3);
    expect(ludo.difficulty).toBe('easy');
    expect(ludo.controllers).toEqual(['human', 'bot', 'bot']);
    expect(ludo.players[0]?.name).toBe('Ramesh');

    expect(launchMatch(store.dispatch, SNAKES, people)).toBe('SnakesGame');
    const snakes = store.getState().snakesMatch;
    expect(snakes.board).toBe('jungle');
    expect(snakes.players.map(p => p.name)).toEqual(['Ramesh', 'Sita']);
    expect(snakes.players[1]?.avatar).toBe(friendAvatar('👴', 0));
  });

  it("never gives a friend the phone owner's face", () => {
    for (const own of AVATARS) {
      for (let i = 0; i < 3; i++) {
        expect(friendAvatar(own, i)).not.toBe(own);
      }
    }
  });
});
