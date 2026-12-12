import { useEffect, useState } from 'react';
import { voice, type VoicePrompter } from './voicePrompter';

/**
 * Which of `languages` this phone can read aloud. Starts empty and fills in once the phone's
 * text-to-speech answers; speech stops when the screen goes away.
 */
export function useSpeakable(
  languages: readonly string[],
  prompter: VoicePrompter = voice,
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
      prompter.stop();
    };
  }, [key, prompter]);
  return speakable;
}
