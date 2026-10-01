/**
 * i18next setup (FR-02). Every user-facing string lives in locales/<code>.json; Hindi and Bhojpuri
 * texts need review by native speakers before release (tracked in docs/PROGRESS.md).
 */
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import bho from './locales/bho.json';
import en from './locales/en.json';
import hi from './locales/hi.json';
import type { LanguageCode } from './languages';

export const resources = {
  hi: { translation: hi },
  bho: { translation: bho },
  en: { translation: en },
} as const;

export const DEFAULT_LANGUAGE: LanguageCode = 'hi';

export function initI18n(language: LanguageCode = DEFAULT_LANGUAGE) {
  if (!i18next.isInitialized) {
    i18next.use(initReactI18next).init({
      resources,
      lng: language,
      fallbackLng: 'hi',
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  }
  return i18next;
}

export function setLanguage(language: LanguageCode): void {
  if (i18next.language !== language) {
    i18next.changeLanguage(language);
  }
}
