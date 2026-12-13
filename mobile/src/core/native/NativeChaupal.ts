/**
 * Codegen spec of the app's own native module (Android: ChaupalNativeModule.kt): low-latency sound
 * effects (SoundPool, lowered while the voice speaks), the looping background tune (MediaPlayer), crash reports captured by the
 * native uncaught-exception handler (NFR-Reliability), SecureRandom bytes for offline seeds and
 * text-to-speech for voice samples and read-aloud rules (FR-02). `get` (not `getEnforcing`) keeps tests and
 * other platforms working without it.
 */
import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  getConstants(): {
    appVersion: string;
    buildNumber: string;
    device: string;
    osVersion: string;
    /** Game server baked into this build (`-PchaupalServer=...`); empty for the default. */
    defaultServer: string;
  };
  preloadSounds(names: ReadonlyArray<string>): void;
  /** Plays a preloaded effect; `rate` (0.5–2) changes its speed and pitch. Quieter while speaking. */
  playSound(name: string, volume: number, rate: number): void;
  playMusic(name: string, volume: number): void;
  stopMusic(): void;
  /** Crash reports saved since the last call (a JSON array), removed from the device. */
  takeCrashReports(): Promise<string>;
  /** `bytes` (1–64) bytes from the phone's SecureRandom as lowercase hex: offline dice seeds. */
  randomHex(bytes: number): string;
  /** Reads `text` aloud with the phone's text-to-speech in `language` (hi, bho, en). */
  speak(text: string, language: string): void;
  stopSpeaking(): void;
  /** Whether this phone has a text-to-speech voice for `language`. */
  canSpeak(language: string): Promise<boolean>;
  /** Opens the phone's screen for downloading text-to-speech voices (free, from the phone maker). */
  openVoiceSettings(): void;
  /** The first screen is drawn: the launch logo behind the app can go. */
  appReady(): void;
}

export default TurboModuleRegistry.get<Spec>('ChaupalNative');
