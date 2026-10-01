import { configureStore } from '@reduxjs/toolkit';
import type { KeyValueStore } from '../core/storage/kvStore';
import { settingsReducer } from '../features/settings/settingsSlice';
import { onlineReducer } from '../features/online/onlineSlice';
import { ludoMatchReducer } from '../games/ludo/match/ludoMatchSlice';
import { loadPersisted, savePersisted } from './persistence';

export function createAppStore(storage: KeyValueStore) {
  const store = configureStore({
    // Online state is not persisted: after a restart the server is the source of truth.
    reducer: { settings: settingsReducer, ludoMatch: ludoMatchReducer, online: onlineReducer },
    preloadedState: loadPersisted(storage),
  });
  let saved = store.getState();
  store.subscribe(() => {
    const state = store.getState();
    if (state.settings !== saved.settings || state.ludoMatch !== saved.ludoMatch) {
      saved = state;
      savePersisted(storage, state);
    }
  });
  return store;
}

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
