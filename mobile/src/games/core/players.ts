/**
 * Who sits at each seat of an offline match (FR-06): the person holding the phone, friends passing
 * it around (pass-and-play), or the computer. Shared by every game.
 */
export type Controller = 'human' | 'bot';

/** vs computer (one human, the rest bots) or pass-and-play (several humans on one phone). */
export type PlayMode = 'computer' | 'local';

export interface SeatPlayer {
  readonly controller: Controller;
  /** Display name; empty for computer players, whose names are localised when shown. */
  readonly name: string;
  readonly avatar: string;
}

export const BOT_AVATAR = '🤖';
export const MAX_NAME_LENGTH = 16;

/** Avatars a player can pick (emoji keep the APK small and render on every Android version). */
export const AVATARS: readonly string[] = [
  '👳‍♂️',
  '🧕',
  '👨‍🌾',
  '👩‍🌾',
  '🧔',
  '👵',
  '👴',
  '👦',
  '👧',
  '🐯',
  '🦁',
  '🐘',
];

export function isSeatPlayer(value: unknown): value is SeatPlayer {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const seat = value as Record<string, unknown>;
  return (
    (seat.controller === 'human' || seat.controller === 'bot') &&
    typeof seat.name === 'string' &&
    seat.name.length <= MAX_NAME_LENGTH &&
    typeof seat.avatar === 'string'
  );
}

/** A name typed by a player: trimmed, inner spaces collapsed, cut to the maximum length. */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
}
