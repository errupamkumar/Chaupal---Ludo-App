import { configureStore } from '@reduxjs/toolkit';
import type { KeyValueStore } from '../core/storage/kvStore';
import { onlineReducer } from '../features/online/onlineSlice';
import { profileReducer } from '../features/profile/profileSlice';
import { settingsReducer } from '../features/settings/settingsSlice';
import { ludoMatchReducer } from '../games/ludo/match/ludoMatchSlice';
import { snakesMatchReducer } from '../games/snakes/match/snakesMatchSlice';
import { loadPersisted, savePersisted } from './persistence';

const PERSISTED = ['settings', 'profile', 'ludoMatch', 'snakesMatch'] as const;

export function createAppStore(storage: KeyValueStore) {
  const store = configureStore({
    // Online state is not persisted: after a restart the server is the source of truth.
    reducer: {
      settings: settingsReducer,
      profile: profileReducer,
      ludoMatch: ludoMatchReducer,
      snakesMatch: snakesMatchReducer,
      online: onlineReducer,
    },
    preloadedState: loadPersisted(storage),
  });
  let saved = store.getState();
  store.subscribe(() => {
    const state = store.getState();
    if (PERSISTED.some(key => state[key] !== saved[key])) {
      saved = state;
      savePersisted(storage, state);
    }
  });
  return store;
}

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
