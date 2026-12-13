/** Languages offered at MVP (BRD scope); more arrive as on-demand packs in Milestone 4. */
/**
 * `glyph` is the letter on the language's button; `otherName` is its name in the other script, so
 * a player who reads only one of them still finds it.
 */
export const LANGUAGES = [
  { code: 'hi', nativeName: 'हिन्दी', otherName: 'Hindi', glyph: 'अ' },
  { code: 'bho', nativeName: 'भोजपुरी', otherName: 'Bhojpuri', glyph: 'भ' },
  { code: 'en', nativeName: 'English', otherName: 'अंग्रेज़ी', glyph: 'A' },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];

export function isLanguageCode(value: unknown): value is LanguageCode {
  return LANGUAGES.some(language => language.code === value);
}
