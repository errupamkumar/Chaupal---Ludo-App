/**
 * What to tell the player after each move, as an i18n key plus parameters. Kept pure so it can be
 * unit-tested and later drive voice prompts (FR-12) from the same source.
 */
import type { LudoEvent, LudoState } from '../engine/types';
import type { Controller } from './ludoMatchSlice';

export interface StatusMessage {
  readonly key: string;
  readonly params?: Record<string, string | number>;
}

const EVENT_MESSAGES: Partial<Record<LudoEvent['type'], string>> = {
  captured: 'ludo.captured',
  reachedHome: 'ludo.reachedHome',
  forfeited: 'ludo.forfeited',
  noMove: 'ludo.noMove',
};

/** The most notable thing that just happened, if any (captures beat everything). */
export function eventMessage(events: readonly LudoEvent[]): StatusMessage | undefined {
  const priority: LudoEvent['type'][] = ['captured', 'reachedHome', 'forfeited', 'noMove'];
  for (const type of priority) {
    const key = EVENT_MESSAGES[type];
    if (key && events.some(event => event.type === type)) {
      return { key };
    }
  }
  return undefined;
}

/** The instruction for the current turn. */
export function turnMessage(
  game: LudoState,
  controllers: readonly Controller[],
  playerName: (player: number) => string,
): StatusMessage {
  if (controllers[game.current] !== 'human') {
    return { key: 'ludo.waiting', params: { name: playerName(game.current) } };
  }
  return { key: game.phase === 'move' ? 'ludo.pickToken' : 'ludo.yourTurn' };
}

/** The dice face to show: the pending value, else the last roll. */
export function shownDice(game: LudoState, events: readonly LudoEvent[]): number | null {
  if (game.dice !== null) {
    return game.dice;
  }
  const rolled = [...events].reverse().find(event => event.type === 'rolled');
  return rolled?.type === 'rolled' ? rolled.value : null;
}
