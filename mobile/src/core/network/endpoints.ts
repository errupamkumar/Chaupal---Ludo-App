/**
 * Backend addresses (review finding M7).
 * - Development: the same host that serves the JavaScript bundle (Metro), so the emulator
 *   (10.0.2.2) and real phones on the same Wi-Fi both reach the developer's machine.
 * - Release: TLS-only India-region endpoints; the domain is set before launch (follow-up F-07).
 */
import { NativeModules } from 'react-native';

export interface Endpoints {
  readonly apiBaseUrl: string;
  readonly realtimeUrl: string;
}

export const API_PORT = 8080;
export const REALTIME_PORT = 8085;
const EMULATOR_HOST = '10.0.2.2';

export const RELEASE_ENDPOINTS: Endpoints = {
  apiBaseUrl: 'https://api.chaupal.example',
  realtimeUrl: 'wss://rt.chaupal.example/ws/v1',
};

/** Host of a bundle URL such as http://192.168.1.5:8081/index.bundle, if any. */
export function hostOf(scriptUrl: string | undefined | null): string | null {
  const match = /^https?:\/\/([^/:]+)/.exec(scriptUrl ?? '');
  return match?.[1] ?? null;
}

export function devEndpoints(host: string): Endpoints {
  return {
    apiBaseUrl: `http://${host}:${API_PORT}`,
    realtimeUrl: `ws://${host}:${REALTIME_PORT}/ws/v1`,
  };
}

export function resolveEndpoints(isDev: boolean, scriptUrl: string | undefined | null): Endpoints {
  if (!isDev) {
    return RELEASE_ENDPOINTS;
  }
  // localhost means a USB phone using `adb reverse`; the emulator's bundle URL already says 10.0.2.2.
  return devEndpoints(hostOf(scriptUrl) ?? EMULATOR_HOST);
}

export const endpoints: Endpoints = resolveEndpoints(
  __DEV__,
  (NativeModules.SourceCode as { scriptURL?: string } | undefined)?.scriptURL,
);
