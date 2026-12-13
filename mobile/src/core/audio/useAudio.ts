import { useCallback, useEffect, useRef } from 'react';
import { AppState, Vibration } from 'react-native';
import { useAppSelector } from '../../app/hooks';
import { audio, type Cue, type SoundName } from './sounds';

/**
 * A screen's own press sound ('turn' for Start, 'win'…), honouring the sound setting. Buttons tap
 * by themselves; a press that calls this is heard once, with this sound instead of the tap.
 */
export function useTapSound(): (sound?: SoundName) => void {
  const enabled = useAppSelector(state => state.settings.sound);
  return useCallback((sound: SoundName = 'tap') => audio.pressSound(sound, enabled), [enabled]);
}

/** Keeps the buttons' own tap in step with Settings → Sounds (once, at the app's root). */
export function useSoundSetting(): void {
  const enabled = useAppSelector(state => state.settings.sound);
  useEffect(() => {
    audio.setEffectsEnabled(enabled);
  }, [enabled]);
}

/**
 * Plays the cues of a new batch of game events (each batch is a new array). Pending cues are
 * cancelled when the next batch arrives or the screen closes.
 */
export function useEventSounds(cues: readonly Cue[]): void {
  const enabled = useAppSelector(state => state.settings.sound);
  useEffect(() => (enabled && cues.length > 0 ? audio.playCues(cues) : undefined), [cues, enabled]);
}

/**
 * One vibration per batch of events (`batch` changes identity with every new batch), honouring the
 * vibration setting.
 */
export function useEventVibration(ms: number | null, batch: unknown): void {
  const enabled = useAppSelector(state => state.settings.haptics);
  const duration = useRef(ms);
  duration.current = ms;
  useEffect(() => {
    if (enabled && batch !== undefined && duration.current !== null) {
      Vibration.vibrate(duration.current);
    }
  }, [batch, enabled]);
}

/** Keeps the background tune in line with the music setting (paused natively in background). */
export function useBackgroundMusic(): void {
  const enabled = useAppSelector(state => state.settings.music);
  useEffect(() => {
    audio.preload();
    if (!enabled) {
      audio.stopMusic();
      return undefined;
    }
    audio.startMusic();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        audio.startMusic();
      }
    });
    return () => subscription.remove();
  }, [enabled]);
}
