import { createHash } from 'crypto';
import { createMemoryStore, writeJson } from '../core/storage/kvStore';
import { matchRecorded, profileEdited } from '../features/profile/profileSlice';
import { languageChosen, settingToggled } from '../features/settings/settingsSlice';
import { buildSnakesSetup } from '../games/snakes/match/presets';
import { snakesMatchStarted, snakesRolled } from '../games/snakes/match/snakesMatchSlice';
import { readSpecJson } from '../games/core/rulesSpec.test-helpers';
import type { LudoConfig } from '../games/ludo/engine/types';
import { moveRequested, offlineMatchStarted } from '../games/ludo/match/ludoMatchSlice';
import { PERSIST_KEY, loadPersisted } from './persistence';
import { createAppStore } from './store';

const quick = readSpecJson<Record<string, LudoConfig>>('ludo', 'presets.json').quick as LudoConfig;
const seed = createHash('sha256').update('store').digest('hex');

describe('NFR-Offline app state persistence', () => {
  it('starts with no language chosen and no match', () => {
    const state = createAppStore(createMemoryStore()).getState();
    expect(state.settings.language).toBeNull();
    expect(state.ludoMatch.game).toBeNull();
  });

  it('restores the language and a match in progress after a restart (FR-02)', () => {
    const storage = createMemoryStore();
    const first = createAppStore(storage);
    first.dispatch(languageChosen('bho'));
    first.dispatch(offlineMatchStarted({ config: quick, seed, controllers: ['human', 'bot'] }));
    first.dispatch(moveRequested({ type: 'roll' }));

    const restarted = createAppStore(storage).getState();
    expect(restarted.settings.language).toBe('bho');
    expect(restarted.ludoMatch.game).toEqual(first.getState().ludoMatch.game);
    expect(restarted.ludoMatch.moveCount).toBe(1);
  });

  it('ignores saved state from another version or with an unknown language', () => {
    const storage = createMemoryStore();
    writeJson(storage, PERSIST_KEY, { version: 99, settings: { language: 'hi' } });
    expect(loadPersisted(storage).settings.language).toBeNull();

    writeJson(storage, PERSIST_KEY, { version: 1, settings: { language: 'xx' }, ludoMatch: {} });
    const loaded = loadPersisted(storage);
    expect(loaded.settings.language).toBeNull();
    expect(loaded.ludoMatch.game).toBeNull();
  });

  it('drops a saved offline match whose rules, seed or seats no longer make sense', () => {
    const storage = createMemoryStore();
    const first = createAppStore(storage);
    first.dispatch(offlineMatchStarted({ config: quick, seed, controllers: ['human', 'bot'] }));
    const saved = JSON.parse(storage.getString(PERSIST_KEY) as string);

    writeJson(storage, PERSIST_KEY, {
      ...saved,
      ludoMatch: { ...saved.ludoMatch, game: { ...saved.ludoMatch.game, config: { players: 9 } } },
    });
    expect(loadPersisted(storage).ludoMatch.game).toBeNull();

    writeJson(storage, PERSIST_KEY, {
      ...saved,
      ludoMatch: { ...saved.ludoMatch, controllers: ['human'] },
    });
    expect(loadPersisted(storage).ludoMatch.game).toBeNull();

    writeJson(storage, PERSIST_KEY, saved);
    expect(loadPersisted(storage).ludoMatch.game).not.toBeNull();
  });

  it('restores the profile, settings and a Snakes & Ladders game after a restart', () => {
    const storage = createMemoryStore();
    const first = createAppStore(storage);
    first.dispatch(profileEdited({ name: 'Ramesh', avatar: '👨‍🌾' }));
    first.dispatch(matchRecorded({ game: 'ludo', matchKey: 'k', won: true }));
    first.dispatch(settingToggled('music'));
    const setup = buildSnakesSetup({
      board: 'temple',
      players: 3,
      mode: 'local',
      me: { name: 'Ramesh', avatar: '👨‍🌾' },
    });
    first.dispatch(snakesMatchStarted({ ...setup, seed }));
    first.dispatch(snakesRolled());

    const restarted = createAppStore(storage).getState();
    expect(restarted.profile.name).toBe('Ramesh');
    expect(restarted.profile.stats.ludo.won).toBe(1);
    expect(restarted.settings.music).toBe(false);
    expect(restarted.snakesMatch.board).toBe('temple');
    expect(restarted.snakesMatch.game).toEqual(first.getState().snakesMatch.game);
    expect(restarted.snakesMatch.controllers).toEqual(['human', 'human', 'human']);
  });

  it('gives a Ludo game saved by an older version default names, level and colours', () => {
    const storage = createMemoryStore();
    const first = createAppStore(storage);
    first.dispatch(offlineMatchStarted({ config: quick, seed, controllers: ['human', 'bot'] }));
    const saved = JSON.parse(storage.getString(PERSIST_KEY) as string);
    // What version 1.0 saved: no names, level, mode or colour.
    const { game, controllers, lastEvents, moveCount, lastRoll, error } = saved.ludoMatch;
    const old = { game, controllers, lastEvents, moveCount, lastRoll, error, colorOffset: -1 };
    writeJson(storage, PERSIST_KEY, { ...saved, ludoMatch: old });
    const loaded = loadPersisted(storage).ludoMatch;
    expect(loaded.game).not.toBeNull();
    expect(loaded.players).toEqual([]);
    expect(loaded.difficulty).toBe('medium');
    expect(loaded.mode).toBe('computer');
    expect(loaded.colorOffset).toBe(3);
  });

  it('drops a damaged Snakes & Ladders game', () => {
    const storage = createMemoryStore();
    const first = createAppStore(storage);
    const setup = buildSnakesSetup({
      board: 'classic',
      players: 2,
      mode: 'computer',
      me: { name: '', avatar: '🧕' },
    });
    first.dispatch(snakesMatchStarted({ ...setup, seed }));
    const saved = JSON.parse(storage.getString(PERSIST_KEY) as string);
    writeJson(storage, PERSIST_KEY, {
      ...saved,
      snakesMatch: { ...saved.snakesMatch, players: [saved.snakesMatch.players[0]] },
    });
    expect(loadPersisted(storage).snakesMatch.game).toBeNull();
  });
});
