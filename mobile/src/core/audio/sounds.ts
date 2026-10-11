/**
 * Sound effects and the background tune (BRD Art and audio). The sounds are original, synthesised
 * by tools/generate-sounds.py and bundled as small OGG files; playback goes through the app's
 * native module. When the module is missing (tests, other platforms) everything is silent.
 */
import NativeChaupal, { type Spec } from '../native/NativeChaupal';

export type SoundName =
  | 'dice'
  | 'step'
  | 'enter'
  | 'capture'
  | 'home'
  | 'six'
  | 'tap'
  | 'turn'
  | 'ladder'
  | 'snake'
  | 'win'
  | 'lose';

export const SOUND_FILES: Readonly<Record<SoundName, string>> = {
  dice: 'sfx_dice',
  step: 'sfx_step',
  enter: 'sfx_enter',
  capture: 'sfx_capture',
  home: 'sfx_home',
  six: 'sfx_six',
  tap: 'sfx_tap',
  turn: 'sfx_turn',
  ladder: 'sfx_ladder',
  snake: 'sfx_snake',
  win: 'sfx_win',
  lose: 'sfx_lose',
};

export const MUSIC_FILE = 'music_mela';
export const MUSIC_VOLUME = 0.3;

/** A sound to play `delayMs` after a move, timed to the board animation. */
export interface Cue {
  readonly sound: SoundName;
  readonly delayMs: number;
}

type AudioModule = Pick<Spec, 'preloadSounds' | 'playSound' | 'playMusic' | 'stopMusic'>;

export function createAudio(native: AudioModule | null) {
  let preloaded = false;
  return {
    preload() {
      if (native && !preloaded) {
        native.preloadSounds(Object.values(SOUND_FILES));
        preloaded = true;
      }
    },
    play(sound: SoundName, volume = 1) {
      native?.playSound(SOUND_FILES[sound], volume);
    },
    /** Plays cues on their delays; returns a function that cancels the ones not yet played. */
    playCues(cues: readonly Cue[]): () => void {
      const timers = cues.map(cue =>
        setTimeout(() => native?.playSound(SOUND_FILES[cue.sound], 1), cue.delayMs),
      );
      return () => timers.forEach(clearTimeout);
    },
    startMusic() {
      native?.playMusic(MUSIC_FILE, MUSIC_VOLUME);
    },
    stopMusic() {
      native?.stopMusic();
    },
  };
}

export type Audio = ReturnType<typeof createAudio>;

/** The app-wide audio, backed by the native module when it exists. */
export const audio: Audio = createAudio(NativeChaupal ?? null);
