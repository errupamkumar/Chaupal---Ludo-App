import { ludoCues, HOP_MS } from '../../games/ludo/match/cues';
import { snakesCues, snakesHaptic } from '../../games/snakes/match/cues';
import { SNAKES_TIMING } from '../../games/snakes/match/presets';
import { createAudio, MUSIC_FILE, SOUND_FILES } from './sounds';

function fakeNative() {
  return {
    preloadSounds: jest.fn(),
    playSound: jest.fn(),
    playMusic: jest.fn(),
    stopMusic: jest.fn(),
  };
}

describe('Sound effects and music', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('preloads every effect once and plays by name', () => {
    const native = fakeNative();
    const audio = createAudio(native);
    audio.preload();
    audio.preload();
    expect(native.preloadSounds).toHaveBeenCalledTimes(1);
    expect(native.preloadSounds).toHaveBeenCalledWith(Object.values(SOUND_FILES));
    audio.play('capture', 0.5);
    expect(native.playSound).toHaveBeenCalledWith('sfx_capture', 0.5);
  });

  it('plays cues on their delays and cancels the rest', () => {
    const native = fakeNative();
    const cancel = createAudio(native).playCues([
      { sound: 'dice', delayMs: 0 },
      { sound: 'six', delayMs: 300 },
    ]);
    jest.advanceTimersByTime(10);
    expect(native.playSound).toHaveBeenCalledTimes(1);
    cancel();
    jest.advanceTimersByTime(500);
    expect(native.playSound).toHaveBeenCalledTimes(1);
  });

  it('starts and stops the background tune', () => {
    const native = fakeNative();
    const audio = createAudio(native);
    audio.startMusic();
    audio.stopMusic();
    expect(native.playMusic).toHaveBeenCalledWith(MUSIC_FILE, expect.any(Number));
    expect(native.stopMusic).toHaveBeenCalled();
  });

  it('is silent without the native module', () => {
    const audio = createAudio(null);
    expect(() => {
      audio.preload();
      audio.play('tap');
      audio.startMusic();
      audio.stopMusic();
      audio.playCues([{ sound: 'tap', delayMs: 0 }])();
    }).not.toThrow();
  });
});

describe('Game sound cues', () => {
  it('Ludo: dice, a sparkle on six, one step per square and the capture on landing', () => {
    const cues = ludoCues([
      { type: 'rolled', player: 0, value: 6 },
      { type: 'moved', player: 0, token: 0, from: 2, to: 8 },
      { type: 'captured', player: 1, token: 0, by: 0 },
      { type: 'captured', player: 1, token: 1, by: 0 },
    ]);
    expect(cues.filter(c => c.sound === 'step')).toHaveLength(6);
    expect(cues.find(c => c.sound === 'six')).toBeDefined();
    expect(cues.filter(c => c.sound === 'capture')).toEqual([
      { sound: 'capture', delayMs: 6 * HOP_MS },
    ]);
  });

  it('Ludo: entering and reaching home', () => {
    expect(ludoCues([{ type: 'entered', player: 0, token: 1 }])).toEqual([
      { sound: 'enter', delayMs: 0 },
    ]);
    const home = ludoCues([
      { type: 'moved', player: 0, token: 0, from: 54, to: 56 },
      { type: 'reachedHome', player: 0, token: 0 },
    ]);
    expect(home[home.length - 1]).toEqual({ sound: 'home', delayMs: 2 * HOP_MS });
  });

  it('Snakes & Ladders: steps, then the ladder or snake, then the finish', () => {
    const cues = snakesCues([
      { type: 'rolled', player: 0, value: 3 },
      { type: 'moved', player: 0, from: 77, to: 80 },
      { type: 'climbed', player: 0, from: 80, to: 100 },
      { type: 'playerFinished', player: 0, place: 1 },
    ]);
    const landing = 3 * SNAKES_TIMING.stepMs;
    expect(cues).toContainEqual({ sound: 'ladder', delayMs: landing });
    expect(cues).toContainEqual({ sound: 'home', delayMs: landing + SNAKES_TIMING.jumpMs });
    expect(snakesCues([{ type: 'bitten', player: 1, from: 16, to: 6 }])).toEqual([
      { sound: 'snake', delayMs: 0 },
    ]);
  });

  it('Snakes & Ladders: vibrates for bites, climbs and the end', () => {
    expect(snakesHaptic([{ type: 'gameOver', ranking: [0, 1] }])).toBe(180);
    expect(snakesHaptic([{ type: 'bitten', player: 0, from: 16, to: 6 }])).toBe(90);
    expect(snakesHaptic([{ type: 'climbed', player: 0, from: 4, to: 14 }])).toBe(40);
    expect(snakesHaptic([{ type: 'rolled', player: 0, value: 2 }])).toBeNull();
  });
});
