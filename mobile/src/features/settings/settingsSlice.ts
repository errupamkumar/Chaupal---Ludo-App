/** Player settings (FR-02 language; sound, music, vibration, voice, board theme, server address). */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { isLanguageCode, type LanguageCode } from '../../core/i18n/languages';

export type BoardTheme = 'classic' | 'royal' | 'festive';
export const BOARD_THEMES: readonly BoardTheme[] = ['classic', 'royal', 'festive'];

export interface SettingsState {
  readonly language: LanguageCode | null;
  readonly sound: boolean;
  readonly music: boolean;
  readonly haptics: boolean;
  /** Spoken lines ("Your turn", "Token cut!") with the phone's text-to-speech. */
  readonly voice: boolean;
  readonly theme: BoardTheme;
  /**
   * The game server chosen by the player (advanced setting), e.g. a computer on the same Wi-Fi.
   * Null means the address built into the app.
   */
  readonly serverUrl: string | null;
}

export const initialSettings: SettingsState = {
  language: null,
  sound: true,
  music: true,
  haptics: true,
  voice: true,
  theme: 'classic',
  serverUrl: null,
};

export type Toggle = 'sound' | 'music' | 'haptics' | 'voice';

const settingsSlice = createSlice({
  name: 'settings',
  initialState: initialSettings,
  reducers: {
    languageChosen(state, action: PayloadAction<LanguageCode>) {
      state.language = action.payload;
    },
    settingToggled(state, action: PayloadAction<Toggle>) {
      state[action.payload] = !state[action.payload];
    },
    themeChosen(state, action: PayloadAction<BoardTheme>) {
      state.theme = action.payload;
    },
    serverUrlChosen(state, action: PayloadAction<string | null>) {
      state.serverUrl = normaliseServerUrl(action.payload);
    },
  },
});

export const { languageChosen, settingToggled, themeChosen, serverUrlChosen } =
  settingsSlice.actions;
export const settingsReducer = settingsSlice.reducer;

/**
 * A server address typed by the player, as `http(s)://host[:port]` without a trailing path, or null
 * for anything else (or empty). A bare host or IP gets `http://` (local Wi-Fi play).
 */
export function normaliseServerUrl(raw: string | null): string | null {
  const text = (raw ?? '').trim();
  if (text === '') {
    return null;
  }
  const withScheme = /^https?:\/\//i.test(text) ? text : `http://${text}`;
  const match = /^(https?):\/\/([a-z0-9.-]+)(:\d{1,5})?\/?$/i.exec(withScheme);
  if (!match) {
    return null;
  }
  const port = match[3] ? Number(match[3].slice(1)) : null;
  if (port !== null && (port < 1 || port > 65535)) {
    return null;
  }
  return `${(match[1] as string).toLowerCase()}://${(match[2] as string).toLowerCase()}${
    match[3] ?? ''
  }`;
}

/** Saved settings, keeping every valid field and defaulting the rest. */
export function restoreSettings(saved: unknown): SettingsState {
  if (typeof saved !== 'object' || saved === null) {
    return initialSettings;
  }
  const s = saved as Record<string, unknown>;
  const bool = (key: Toggle) => (typeof s[key] === 'boolean' ? (s[key] as boolean) : true);
  return {
    language: isLanguageCode(s.language) ? s.language : null,
    sound: bool('sound'),
    music: bool('music'),
    haptics: bool('haptics'),
    voice: bool('voice'),
    theme: BOARD_THEMES.includes(s.theme as BoardTheme) ? (s.theme as BoardTheme) : 'classic',
    serverUrl: typeof s.serverUrl === 'string' ? normaliseServerUrl(s.serverUrl) : null,
  };
}
