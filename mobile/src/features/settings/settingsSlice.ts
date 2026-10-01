/** Player settings (FR-02). Language is null until the player picks one on first launch. */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { LanguageCode } from '../../core/i18n/languages';

export interface SettingsState {
  readonly language: LanguageCode | null;
}

export const initialSettings: SettingsState = { language: null };

const settingsSlice = createSlice({
  name: 'settings',
  initialState: initialSettings,
  reducers: {
    languageChosen(state, action: PayloadAction<LanguageCode>) {
      state.language = action.payload;
    },
  },
});

export const { languageChosen } = settingsSlice.actions;
export const settingsReducer = settingsSlice.reducer;
