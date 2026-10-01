import { useEffect } from 'react';
import { Vibration } from 'react-native';
import type { LudoEvent } from '../engine/types';
import { hapticFor } from './feedback';

/** Plays a short vibration when a new batch of events contains a capture, home or win. */
export function useHaptics(events: readonly LudoEvent[]): void {
  useEffect(() => {
    const ms = hapticFor(events);
    if (ms !== null) {
      Vibration.vibrate(ms);
    }
  }, [events]);
}
