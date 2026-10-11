/**
 * Which sounds a batch of Ludo events makes, timed to the board animation (a token hops one square
 * every HOP_MS). Pure, so the timing is unit-tested.
 */
import type { Cue } from '../../../core/audio/sounds';
import type { LudoEvent } from '../engine/types';

export const HOP_MS = 120;
const SIX_DELAY_MS = 380; // after the dice tumble

export function ludoCues(events: readonly LudoEvent[]): Cue[] {
  const cues: Cue[] = [];
  let landing = 0;
  for (const event of events) {
    switch (event.type) {
      case 'rolled':
        cues.push({ sound: 'dice', delayMs: 0 });
        if (event.value === 6) {
          cues.push({ sound: 'six', delayMs: SIX_DELAY_MS });
        }
        break;
      case 'entered':
        cues.push({ sound: 'enter', delayMs: 0 });
        break;
      case 'moved': {
        const steps = Math.min(6, Math.max(1, event.to - event.from));
        for (let i = 0; i < steps; i++) {
          cues.push({ sound: 'step', delayMs: i * HOP_MS });
        }
        landing = steps * HOP_MS;
        break;
      }
      case 'captured':
        cues.push({ sound: 'capture', delayMs: landing });
        break;
      case 'reachedHome':
        cues.push({ sound: 'home', delayMs: landing });
        break;
      default:
        break;
    }
  }
  // One capture sound even when several tokens are cut at once.
  return cues.filter(
    (cue, i) => cue.sound !== 'capture' || cues.findIndex(other => other.sound === 'capture') === i,
  );
}
