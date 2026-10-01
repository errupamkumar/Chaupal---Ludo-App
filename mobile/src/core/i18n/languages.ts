/** Languages offered at MVP (BRD scope); more arrive as on-demand packs in Milestone 4. */
export const LANGUAGES = [
  { code: 'hi', nativeName: 'हिन्दी' },
  { code: 'bho', nativeName: 'भोजपुरी' },
  { code: 'en', nativeName: 'English' },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];

export function isLanguageCode(value: unknown): value is LanguageCode {
  return LANGUAGES.some(language => language.code === value);
}
