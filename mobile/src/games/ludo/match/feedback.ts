/**
 * Haptic feedback for big moments (captures, tokens home). The pattern choice is pure so it can be
 * tested; the hook that plays it lives with the screens.
 */
import type { LudoEvent } from '../engine/types';

/** Vibration in milliseconds for a batch of events, or null for none. */
export function hapticFor(events: readonly LudoEvent[]): number | null {
  if (events.some(e => e.type === 'gameOver')) {
    return 180;
  }
  if (events.some(e => e.type === 'captured')) {
    return 90;
  }
  if (events.some(e => e.type === 'reachedHome')) {
    return 50;
  }
  return null;
}
