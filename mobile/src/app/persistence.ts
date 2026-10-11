/**
 * Saves the parts of the app state that must survive a restart (NFR-Offline): settings, the
 * profile and offline matches in progress. Stored under a versioned key; anything unreadable is
 * dropped field by field, so one damaged value never loses the rest.
 */
import { readJson, writeJson, type KeyValueStore } from '../core/storage/kvStore';
import { restoreProfile, type ProfileState } from '../features/profile/profileSlice';
import { restoreSettings, type SettingsState } from '../features/settings/settingsSlice';
import { isSeatPlayer } from '../games/core/players';
import { isValidSeed } from '../games/core/rng';
import { DIFFICULTIES } from '../games/ludo/ai/ludoBot';
import { validateConfig } from '../games/ludo/engine/config';
import { initialLudoMatch, type LudoMatchState } from '../games/ludo/match/ludoMatchSlice';
import { validateSnakesConfig } from '../games/snakes/engine/config';
import { initialSnakesMatch, type SnakesMatchState } from '../games/snakes/match/snakesMatchSlice';

export const PERSIST_KEY = 'app-state';
export const PERSIST_VERSION = 1;

export interface PersistedState {
  readonly settings: SettingsState;
  readonly profile: ProfileState;
  readonly ludoMatch: LudoMatchState;
  readonly snakesMatch: SnakesMatchState;
}

interface Envelope extends PersistedState {
  readonly version: number;
}

export function loadPersisted(store: KeyValueStore): PersistedState {
  const saved = readJson<Partial<Envelope>>(store, PERSIST_KEY);
  if (!saved || saved.version !== PERSIST_VERSION) {
    return {
      settings: restoreSettings(null),
      profile: restoreProfile(null),
      ludoMatch: initialLudoMatch,
      snakesMatch: initialSnakesMatch,
    };
  }
  return {
    settings: restoreSettings(saved.settings),
    profile: restoreProfile(saved.profile),
    ludoMatch: restorableMatch(saved.ludoMatch) ?? initialLudoMatch,
    snakesMatch: restorableSnakes(saved.snakesMatch) ?? initialSnakesMatch,
  };
}

function seatsFit(players: unknown, count: number): boolean {
  return Array.isArray(players) && players.length === count && players.every(isSeatPlayer);
}

/** A saved offline match is restored only if its rules, seed and seats still make sense. */
function restorableMatch(match: Partial<LudoMatchState> | undefined): LudoMatchState | null {
  const game = match?.game;
  if (!match || !game || !Array.isArray(match.controllers)) {
    return null;
  }
  try {
    validateConfig(game.config);
  } catch {
    return null;
  }
  const consistent =
    isValidSeed(game.rng?.seed ?? '') &&
    match.controllers.length === game.config.players &&
    game.tokens.length === game.config.players;
  if (!consistent) {
    return null;
  }
  return {
    ...initialLudoMatch,
    ...match,
    game,
    // Matches saved before names, levels and colours existed get the defaults.
    players: seatsFit(match.players, game.config.players) ? match.players ?? [] : [],
    difficulty: DIFFICULTIES.includes(match.difficulty as never)
      ? match.difficulty ?? 'medium'
      : 'medium',
    mode: match.mode === 'local' ? 'local' : 'computer',
    colorOffset: Number.isInteger(match.colorOffset)
      ? (((match.colorOffset as number) % 4) + 4) % 4
      : 0,
  };
}

function restorableSnakes(match: Partial<SnakesMatchState> | undefined): SnakesMatchState | null {
  const game = match?.game;
  if (!match || !game) {
    return null;
  }
  try {
    validateSnakesConfig(game.config);
  } catch {
    return null;
  }
  const count = game.config.players;
  const consistent =
    isValidSeed(game.rng?.seed ?? '') &&
    Array.isArray(game.positions) &&
    game.positions.length === count &&
    seatsFit(match.players, count) &&
    typeof match.board === 'string';
  if (!consistent) {
    return null;
  }
  const players = match.players ?? [];
  return {
    ...initialSnakesMatch,
    ...match,
    game,
    players,
    controllers: players.map(p => p.controller),
    mode: match.mode === 'local' ? 'local' : 'computer',
  };
}

export function savePersisted(store: KeyValueStore, state: PersistedState): void {
  const envelope: Envelope = {
    version: PERSIST_VERSION,
    settings: state.settings,
    profile: state.profile,
    ludoMatch: state.ludoMatch,
    snakesMatch: state.snakesMatch,
  };
  writeJson(store, PERSIST_KEY, envelope);
}
