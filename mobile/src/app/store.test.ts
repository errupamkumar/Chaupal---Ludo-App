import { createHash } from 'crypto';
import { createMemoryStore, writeJson } from '../core/storage/kvStore';
import { languageChosen } from '../features/settings/settingsSlice';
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
});
