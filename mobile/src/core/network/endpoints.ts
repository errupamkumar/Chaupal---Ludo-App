/**
 * Backend addresses (review finding M7), in order of precedence:
 * 1. the server the player typed in Settings (e.g. a computer running Chaupal on the same Wi-Fi);
 * 2. the server baked into this build (`-PchaupalServer=...`, read through the native module);
 * 3. development: the host that serves the JavaScript bundle (Metro), so the emulator (10.0.2.2)
 *    and real phones on the same Wi-Fi both reach the developer's machine;
 * 4. release: TLS-only India-region endpoints (domain set before launch, follow-up F-07).
 */
import { NativeModules } from 'react-native';
import NativeChaupal from '../native/NativeChaupal';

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

/**
 * Endpoints of a server given as `http(s)://host[:port]` (see normaliseServerUrl):
 * - plain `http://host` or `http://host:8080` is a Chaupal server run locally (API on 8080,
 *   realtime on 8085);
 * - anything else (https, or another port) is one origin behind a proxy that serves both the API
 *   and `/ws/v1`.
 */
export function endpointsForServer(server: string): Endpoints {
  const match = /^(https?):\/\/([^/:]+)(?::(\d+))?$/.exec(server);
  if (!match) {
    throw new RangeError(`not a server address: ${server}`);
  }
  const [, scheme, host, port] = match as unknown as [string, string, string, string | undefined];
  if (scheme === 'http' && (port === undefined || Number(port) === API_PORT)) {
    return devEndpoints(host);
  }
  const origin = `${host}${port ? `:${port}` : ''}`;
  const ws = scheme === 'https' ? 'wss' : 'ws';
  return { apiBaseUrl: `${scheme}://${origin}`, realtimeUrl: `${ws}://${origin}/ws/v1` };
}

export function resolveEndpoints(
  isDev: boolean,
  scriptUrl: string | undefined | null,
  builtInServer = '',
): Endpoints {
  if (builtInServer !== '') {
    return endpointsForServer(builtInServer);
  }
  if (!isDev) {
    return RELEASE_ENDPOINTS;
  }
  // localhost means a USB phone using `adb reverse`; the emulator's bundle URL already says 10.0.2.2.
  return devEndpoints(hostOf(scriptUrl) ?? EMULATOR_HOST);
}

function builtIn(): string {
  try {
    return NativeChaupal?.getConstants().defaultServer ?? '';
  } catch {
    return '';
  }
}

/**
 * Whether this build offers online play (release 1.0 decision, PROJECT_STATUS Q4): always in
 * development, and in a store build only when a game server was baked in with
 * `-PchaupalServer=https://...`. Without one the app is offline-only: no online tiles, coins or
 * leaderboard, and it makes no network calls at all.
 */
export function onlineAvailableFor(isDev: boolean, builtInServer: string): boolean {
  return isDev || builtInServer !== '';
}

export const ONLINE_AVAILABLE: boolean = onlineAvailableFor(__DEV__, builtIn());

/** The advanced "game server address" setting is a developer tool, never shown in store builds. */
export const SERVER_SETTING_VISIBLE: boolean = __DEV__;

/** The app's default endpoints (no server chosen in Settings). */
export const endpoints: Endpoints = resolveEndpoints(
  __DEV__,
  (NativeModules.SourceCode as { scriptURL?: string } | undefined)?.scriptURL,
  builtIn(),
);

/** The endpoints to use now: the player's chosen server, else the default. */
export function endpointsFor(serverUrl: string | null): Endpoints {
  if (serverUrl) {
    try {
      return endpointsForServer(serverUrl);
    } catch {
      // A damaged saved address falls back to the default.
    }
  }
  return endpoints;
}
