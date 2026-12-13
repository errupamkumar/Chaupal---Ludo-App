/** Which sounds a batch of Snakes & Ladders events makes, timed to the token animation. */
import { stepRate, type Cue } from '../../../core/audio/sounds';
import type { SnakesEvent } from '../engine/types';
import { SNAKES_TIMING } from './presets';

export function snakesCues(events: readonly SnakesEvent[]): Cue[] {
  const cues: Cue[] = [];
  let landing = 0;
  for (const event of events) {
    switch (event.type) {
      case 'rolled':
        cues.push({ sound: 'dice', delayMs: 0 });
        break;
      case 'moved': {
        const steps = Math.max(1, event.to - event.from);
        for (let i = 0; i < steps; i++) {
          cues.push({ sound: 'step', delayMs: i * SNAKES_TIMING.stepMs, rate: stepRate(i) });
        }
        landing = steps * SNAKES_TIMING.stepMs;
        break;
      }
      case 'climbed':
        cues.push({ sound: 'ladder', delayMs: landing });
        landing += SNAKES_TIMING.jumpMs;
        break;
      case 'bitten':
        cues.push({ sound: 'snake', delayMs: landing });
        landing += SNAKES_TIMING.jumpMs;
        break;
      case 'playerFinished':
        cues.push({ sound: 'home', delayMs: landing });
        break;
      default:
        break;
    }
  }
  return cues;
}

/** Vibration for a batch of events, or null. */
export function snakesHaptic(events: readonly SnakesEvent[]): number | null {
  if (events.some(e => e.type === 'gameOver')) {
    return 180;
  }
  if (events.some(e => e.type === 'bitten')) {
    return 90;
  }
  if (events.some(e => e.type === 'climbed' || e.type === 'playerFinished')) {
    return 40;
  }
  return null;
}
