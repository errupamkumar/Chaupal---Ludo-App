/**
 * Sound effects and the background tune (BRD Art and audio). The effects are the redesign's "Mela"
 * set (original, synthesised: wood, dholak, bell, ghungroo; docs/redesign/sounds) and the tune is
 * our own; all are small OGG files played through the app's native module. When the module is
 * missing (tests, other platforms) everything is silent.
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
  dice: 'dice',
  step: 'token_step',
  enter: 'token_enter',
  capture: 'capture',
  home: 'token_home',
  six: 'six',
  tap: 'tap',
  turn: 'your_turn',
  ladder: 'ladder',
  snake: 'snake',
  win: 'win',
  lose: 'losing',
};

/** How loud each effect plays (the quiet ones sit under the others, as in the handoff). */
export const SOUND_VOLUMES: Readonly<Record<SoundName, number>> = {
  dice: 1,
  step: 0.8,
  enter: 0.8,
  capture: 1,
  home: 1,
  six: 0.55,
  tap: 0.6,
  turn: 0.45,
  ladder: 1,
  snake: 1,
  win: 1,
  lose: 1,
};

/**
 * Playback speeds for the squares of one move: each step sounds a note higher, so a move climbs a
 * little tune (1, 9/8, 5/4, 3/2, 5/3, 2), and a longer walk starts the tune again.
 */
export const STEP_RATES: readonly number[] = [1, 1.125, 1.25, 1.5, 1.667, 2];

/** The speed for the `index`-th square of a move (0 = the first). */
export function stepRate(index: number): number {
  return STEP_RATES[index % STEP_RATES.length] ?? 1;
}

export const MUSIC_FILE = 'music_mela';
export const MUSIC_VOLUME = 0.3;

/** A sound to play `delayMs` after a move, timed to the board animation. */
export interface Cue {
  readonly sound: SoundName;
  readonly delayMs: number;
  /** Playback speed (pitch): 1 is as recorded. */
  readonly rate?: number;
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
    play(sound: SoundName, volume = SOUND_VOLUMES[sound], rate = 1) {
      native?.playSound(SOUND_FILES[sound], volume, rate);
    },
    /** Plays cues on their delays; returns a function that cancels the ones not yet played. */
    playCues(cues: readonly Cue[]): () => void {
      const timers = cues.map(cue =>
        setTimeout(
          () => native?.playSound(SOUND_FILES[cue.sound], SOUND_VOLUMES[cue.sound], cue.rate ?? 1),
          cue.delayMs,
        ),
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
