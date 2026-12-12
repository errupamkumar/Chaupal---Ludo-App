/**
 * The "How to play" cards (P1-1): one short, picture-first rule per card, in playing order. Texts
 * live in the locale files under `help.<game>.<key>.title|body`; they describe exactly what the
 * engines do (rules-spec/ludo/RULES.md, rules-spec/snakes/RULES.md) with the release 1.0 presets.
 */
export type HelpGame = 'ludo' | 'snakes';

export interface RuleCard {
  readonly key: string;
  /** Emoji shown in the card's medallion (Emoji 5.0 or older, so Android 8 can draw it). */
  readonly icon: string;
}

export const HELP_GAMES: readonly HelpGame[] = ['ludo', 'snakes'];

export const RULE_CARDS: Readonly<Record<HelpGame, readonly RuleCard[]>> = {
  ludo: [
    { key: 'goal', icon: '🏁' },
    { key: 'six', icon: '🎲' },
    { key: 'move', icon: '👆' },
    { key: 'again', icon: '🔁' },
    { key: 'cut', icon: '⚔️' },
    { key: 'safe', icon: '⭐' },
    { key: 'home', icon: '🏠' },
    { key: 'win', icon: '🏆' },
  ],
  snakes: [
    { key: 'goal', icon: '🏁' },
    { key: 'move', icon: '🎲' },
    { key: 'ladder', icon: '⬆️' },
    { key: 'snake', icon: '🐍' },
    { key: 'again', icon: '🔁' },
    { key: 'exact', icon: '🎯' },
  ],
};

/** Locale keys a card needs (used by the i18n completeness test). */
export function ruleCardKeys(game: HelpGame): string[] {
  return RULE_CARDS[game].flatMap(card => [
    `help.${game}.${card.key}.title`,
    `help.${game}.${card.key}.body`,
  ]);
}
