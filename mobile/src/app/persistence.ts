/**
 * Saves the parts of the app state that must survive a restart (NFR-Offline): the chosen language
 * and an offline match in progress. Stored under a versioned key; anything unreadable is ignored.
 */
import { isLanguageCode } from '../core/i18n/languages';
import { readJson, writeJson, type KeyValueStore } from '../core/storage/kvStore';
import { initialSettings, type SettingsState } from '../features/settings/settingsSlice';
import { initialLudoMatch, type LudoMatchState } from '../games/ludo/match/ludoMatchSlice';

export const PERSIST_KEY = 'app-state';
export const PERSIST_VERSION = 1;

export interface PersistedState {
  readonly settings: SettingsState;
  readonly ludoMatch: LudoMatchState;
}

interface Envelope extends PersistedState {
  readonly version: number;
}

export function loadPersisted(store: KeyValueStore): PersistedState {
  const saved = readJson<Partial<Envelope>>(store, PERSIST_KEY);
  if (!saved || saved.version !== PERSIST_VERSION) {
    return { settings: initialSettings, ludoMatch: initialLudoMatch };
  }
  const language = saved.settings?.language;
  const match = saved.ludoMatch;
  return {
    settings: { language: isLanguageCode(language) ? language : null },
    ludoMatch: match?.game && Array.isArray(match.controllers) ? match : initialLudoMatch,
  };
}

export function savePersisted(store: KeyValueStore, state: PersistedState): void {
  const envelope: Envelope = {
    version: PERSIST_VERSION,
    settings: state.settings,
    ludoMatch: state.ludoMatch,
  };
  writeJson(store, PERSIST_KEY, envelope);
}
