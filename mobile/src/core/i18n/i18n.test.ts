import { LANGUAGES, isLanguageCode } from './languages';
import { initI18n, resources, setLanguage } from './i18n';

function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    keysOf(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('FR-02 languages', () => {
  it('offers Hindi, Bhojpuri and English at MVP', () => {
    expect(LANGUAGES.map(l => l.code)).toEqual(['hi', 'bho', 'en']);
    expect(isLanguageCode('bho')).toBe(true);
    expect(isLanguageCode('fr')).toBe(false);
  });

  it('has every string in every language (no missing translations)', () => {
    const english = keysOf(resources.en.translation).sort();
    expect(keysOf(resources.hi.translation).sort()).toEqual(english);
    expect(keysOf(resources.bho.translation).sort()).toEqual(english);
  });

  it('switches language at any time', () => {
    const i18n = initI18n('hi');
    expect(i18n.t('ludo.captured')).toBe('गोटी कट गई!');
    setLanguage('bho');
    expect(i18n.t('ludo.captured')).toBe('गोटी कट गइल!');
    setLanguage('en');
    expect(i18n.t('result.place', { place: 2 })).toBe('Place 2');
  });
});
