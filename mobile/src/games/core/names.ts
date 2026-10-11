/** How players are called on screen, from their seat data (shared by every game). */
import type { TFunction } from 'i18next';
import type { Controller, PlayMode, SeatPlayer } from './players';

/**
 * - computers are "Computer 1", "Computer 2"… in seat order;
 * - people are their typed name, else "You" (vs computer) or "Player 2"… (pass-and-play).
 * Matches saved before names existed have no seat data and fall back to their controllers.
 */
export function seatName(
  t: TFunction,
  players: readonly SeatPlayer[],
  controllers: readonly Controller[],
  player: number,
  mode: PlayMode,
): string {
  const controller = players[player]?.controller ?? controllers[player];
  if (controller === 'bot') {
    const botNumber = controllers.slice(0, player).filter(c => c === 'bot').length + 1;
    return t('ludo.computer', { number: botNumber });
  }
  const name = players[player]?.name;
  if (name) {
    return name;
  }
  return mode === 'local' ? t('ludo.playerN', { number: player + 1 }) : t('ludo.you');
}

/** The avatar shown for a seat (older saved matches have no seat data). */
export function seatAvatar(
  players: readonly SeatPlayer[],
  controllers: readonly Controller[],
  player: number,
): string {
  return players[player]?.avatar ?? (controllers[player] === 'bot' ? '🤖' : '🙂');
}
