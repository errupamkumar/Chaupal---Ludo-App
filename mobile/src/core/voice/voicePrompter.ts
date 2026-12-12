/**
 * Voice for the language sample (FR-02) and read-aloud rules, behind an interface so the backend
 * can be swapped. Phones use their own text-to-speech through the app's native module; a language
 * without a voice on the phone reports `canSpeak = false`, so no silent "listen" button is shown.
 * Recorded per-language voice lines (FR-12) can replace this later without touching the screens.
 */
import NativeChaupal, { type Spec } from '../native/NativeChaupal';

export interface VoicePrompter {
  speak(text: string, language: string): void;
  stop(): void;
  /** Resolves false when nothing would be heard; never rejects. */
  canSpeak(language: string): Promise<boolean>;
  /** Opens the phone's voice download screen (where a language has no voice yet). */
  openSettings(): void;
}

export const silentVoicePrompter: VoicePrompter = {
  speak: () => undefined,
  stop: () => undefined,
  canSpeak: () => Promise.resolve(false),
  openSettings: () => undefined,
};

type VoiceModule = Pick<Spec, 'speak' | 'stopSpeaking' | 'canSpeak'> &
  Partial<Pick<Spec, 'openVoiceSettings'>>;

export function createVoicePrompter(native: VoiceModule | null): VoicePrompter {
  if (!native || typeof native.speak !== 'function') {
    return silentVoicePrompter;
  }
  const known = new Map<string, Promise<boolean>>();
  return {
    speak: (text, language) => {
      if (text.trim().length > 0) {
        native.speak(text, language);
      }
    },
    stop: () => native.stopSpeaking(),
    // A "yes" is remembered; a "no" is asked again next time, so a voice the player downloads
    // later (Settings → "Get the voice") is found without restarting the app.
    canSpeak: language => {
      let answer = known.get(language);
      if (!answer) {
        answer = Promise.resolve()
          .then(() => native.canSpeak(language))
          .then(ok => ok === true)
          .catch(() => false);
        known.set(language, answer);
        answer.then(ok => {
          if (!ok) {
            known.delete(language);
          }
        });
      }
      return answer;
    },
    openSettings: () => {
      try {
        native.openVoiceSettings?.();
      } catch {
        // No settings screen to open: nothing else to do.
      }
    },
  };
}

export const voice: VoicePrompter = createVoicePrompter(NativeChaupal ?? null);
