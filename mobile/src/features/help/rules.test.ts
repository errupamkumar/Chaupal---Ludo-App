import { resources } from '../../core/i18n/i18n';
import { HELP_GAMES, RULE_CARDS, ruleCardKeys } from './rules';

function lookup(tree: unknown, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      tree,
    );
}

/** Emoji 5.0 is the newest set Android 8 (minSdk 26) can draw; newer ones show as empty boxes. */
const NEWER_THAN_ANDROID_8 =
  /[\u{1F6F7}-\u{1F6FF}\u{1F90C}-\u{1F90F}\u{1F971}-\u{1F9CF}\u{1FA00}-\u{1FAFF}]/u;

describe('P1-1 how to play', () => {
  it.each(HELP_GAMES)('has a title and a body for every %s card in every language', game => {
    for (const lang of ['en', 'hi', 'bho'] as const) {
      for (const key of [...ruleCardKeys(game), `help.${game}.name`]) {
        const text = lookup(resources[lang].translation, key);
        expect({ lang, key, ok: typeof text === 'string' && text.trim().length > 0 }).toEqual({
          lang,
          key,
          ok: true,
        });
      }
    }
  });

  it('keeps each card short enough to read at a glance', () => {
    for (const game of HELP_GAMES) {
      for (const key of ruleCardKeys(game)) {
        const text = lookup(resources.en.translation, key) as string;
        expect(text.length).toBeLessThanOrEqual(key.endsWith('.title') ? 32 : 160);
      }
    }
  });

  it('uses only card keys that are unique within a game and icons Android 8 can draw', () => {
    for (const game of HELP_GAMES) {
      const keys = RULE_CARDS[game].map(c => c.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const card of RULE_CARDS[game]) {
        expect(NEWER_THAN_ANDROID_8.test(card.icon)).toBe(false);
      }
    }
  });

  it('teaches the rules the engines enforce (three sixes, safe squares, exact home)', () => {
    const en = resources.en.translation as Record<string, unknown>;
    expect(lookup(en, 'help.ludo.again.body')).toMatch(/three 6s/);
    expect(lookup(en, 'help.ludo.safe.body')).toMatch(/star/);
    expect(lookup(en, 'help.ludo.home.body')).toMatch(/exact/);
    expect(lookup(en, 'help.snakes.exact.body')).toMatch(/exact/);
  });
});
