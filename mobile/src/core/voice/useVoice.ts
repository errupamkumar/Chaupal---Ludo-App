import { useCallback, useEffect, useState } from 'react';
import { useAppSelector } from '../../app/hooks';
import { voice, type VoicePrompter } from './voicePrompter';

/**
 * Which of `languages` this phone can read aloud. Starts empty and fills in once the phone's
 * text-to-speech answers. Speech stops when the screen goes away, unless `keepSpeaking` (a line
 * that should carry on into the next screen, like "You chose Hindi").
 */
export function useSpeakable(
  languages: readonly string[],
  prompter: VoicePrompter = voice,
  { keepSpeaking = false }: { keepSpeaking?: boolean } = {},
): ReadonlySet<string> {
  const [speakable, setSpeakable] = useState<ReadonlySet<string>>(new Set());
  const key = languages.join(',');
  useEffect(() => {
    let alive = true;
    const wanted = key.split(',').filter(Boolean);
    Promise.all(wanted.map(async l => ((await prompter.canSpeak(l)) ? l : null))).then(found => {
      if (alive) {
        setSpeakable(new Set(found.filter((l): l is string => l !== null)));
      }
    });
    return () => {
      alive = false;
      if (!keepSpeaking) {
        prompter.stop();
      }
    };
  }, [key, prompter, keepSpeaking]);
  return speakable;
}

/**
 * Says a line in the player's language, when both sound and the voice setting are on (the 🔊 button
 * on the game table silences voice too). Returns a stable function; empty text is ignored.
 */
export function useSpeech(prompter: VoicePrompter = voice): (text: string) => void {
  const enabled = useAppSelector(state => state.settings.sound && state.settings.voice);
  const language = useAppSelector(state => state.settings.language) ?? 'hi';
  return useCallback(
    (text: string) => {
      if (enabled) {
        prompter.speak(text, language);
      }
    },
    [enabled, language, prompter],
  );
}

/**
 * Speaks `line` after its delay whenever `trigger` changes (a new move, a new step), unless
 * `paused`. A newer line cancels a pending older one.
 */
export function useSpokenLine(
  line: { readonly text: string; readonly delayMs: number } | null,
  trigger: unknown,
  { paused = false, prompter = voice }: { paused?: boolean; prompter?: VoicePrompter } = {},
): void {
  const speak = useSpeech(prompter);
  const text = line?.text ?? '';
  const delayMs = line?.delayMs ?? 0;
  useEffect(() => {
    if (!text || paused) {
      return undefined;
    }
    const timer = setTimeout(() => speak(text), delayMs);
    return () => clearTimeout(timer);
    // Only a new trigger (or un-pausing) speaks; re-renders with the same line stay quiet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger, paused]);
}
