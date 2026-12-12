/**
 * Codegen spec of the app's own native module (Android: ChaupalNativeModule.kt): low-latency sound
 * effects (SoundPool), the looping background tune (MediaPlayer) and crash reports captured by the
 * native uncaught-exception handler (NFR-Reliability). `get` (not `getEnforcing`) keeps tests and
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
  playSound(name: string, volume: number): void;
  playMusic(name: string, volume: number): void;
  stopMusic(): void;
  /** Crash reports saved since the last call (a JSON array), removed from the device. */
  takeCrashReports(): Promise<string>;
}

export default TurboModuleRegistry.get<Spec>('ChaupalNative');
