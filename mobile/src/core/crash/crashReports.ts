/**
 * Crash reporting without a third-party SDK (NFR-Reliability: crash-free users ≥ 99.5%):
 * - JavaScript errors (global handler) and render errors (error boundary) are queued on the device;
 * - native crashes are written by the app's native handler and collected on the next launch;
 * - the queue is uploaded to the game server's /api/v1/crash-reports when it is reachable.
 * Reports hold technical data only: no player id, name or game content (DPDP minimisation).
 */
import { readJson, writeJson, type KeyValueStore } from '../storage/kvStore';
import { fetchWithTimeout } from '../network/http';

export type CrashKind = 'js' | 'native' | 'render';

export interface CrashReport {
  readonly occurredAt: number;
  readonly kind: CrashKind;
  readonly fatal: boolean;
  readonly message: string;
  readonly stack: string;
  readonly appVersion: string;
  readonly osVersion: string;
  readonly device: string;
}

export interface DeviceInfo {
  readonly appVersion: string;
  readonly osVersion: string;
  readonly device: string;
}

export const CRASH_QUEUE_KEY = 'crash-queue';
export const MAX_QUEUED = 10;
export const MAX_BATCH = 10;
const MAX_MESSAGE = 500;
const MAX_STACK = 16_000;
const UPLOAD_TIMEOUT_MS = 8000;
/** React Native rethrows fatal JS errors natively; those duplicates of queued JS reports are dropped. */
const JS_EXCEPTION = 'com.facebook.react.common.JavascriptException';

function clip(text: string, max: number, fallback: string): string {
  const trimmed = text.trim();
  return (trimmed === '' ? fallback : trimmed).slice(0, max);
}

/** A report for an error caught in JavaScript. */
export function reportFor(
  error: unknown,
  kind: CrashKind,
  fatal: boolean,
  info: DeviceInfo,
  now: number,
): CrashReport {
  const err = error instanceof Error ? error : new Error(String(error));
  return {
    occurredAt: now,
    kind,
    fatal,
    message: clip(`${err.name}: ${err.message}`, MAX_MESSAGE, 'Error'),
    stack: clip(err.stack ?? '', MAX_STACK, '-'),
    appVersion: clip(info.appVersion, 32, 'unknown'),
    osVersion: clip(info.osVersion, 32, 'unknown'),
    device: clip(info.device, 80, 'unknown'),
  };
}

export function queuedCrashes(storage: KeyValueStore): CrashReport[] {
  const saved = readJson<CrashReport[]>(storage, CRASH_QUEUE_KEY);
  return Array.isArray(saved) ? saved.slice(-MAX_QUEUED) : [];
}

/** Adds reports to the on-device queue, keeping only the newest MAX_QUEUED. */
export function queueCrashes(storage: KeyValueStore, reports: readonly CrashReport[]): void {
  if (reports.length === 0) {
    return;
  }
  writeJson(storage, CRASH_QUEUE_KEY, [...queuedCrashes(storage), ...reports].slice(-MAX_QUEUED));
}

/** Parses the native module's JSON array of crash reports, keeping only well-formed ones. */
export function parseNativeReports(json: string): CrashReport[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed.flatMap(item => {
    const r = item as Record<string, unknown>;
    if (typeof r.message !== 'string' || typeof r.occurredAt !== 'number') {
      return [];
    }
    if (r.message.startsWith(JS_EXCEPTION)) {
      return []; // the JS global handler already queued this crash, with a better stack
    }
    return [
      {
        occurredAt: r.occurredAt,
        kind: 'native' as const,
        fatal: r.fatal !== false,
        message: clip(r.message, MAX_MESSAGE, 'Error'),
        stack: clip(typeof r.stack === 'string' ? r.stack : '', MAX_STACK, '-'),
        appVersion: clip(String(r.appVersion ?? ''), 32, 'unknown'),
        osVersion: clip(String(r.osVersion ?? ''), 32, 'unknown'),
        device: clip(String(r.device ?? ''), 80, 'unknown'),
      },
    ];
  });
}

export interface UploadDeps {
  readonly storage: KeyValueStore;
  readonly apiBaseUrl: string;
  readonly takeNativeReports: () => Promise<string>;
  readonly fetchFn?: typeof fetch;
}

/**
 * Collects native crash reports into the queue, then uploads the queue in one batch. On success
 * the queue is cleared; on any failure the reports stay queued for the next attempt.
 */
export async function uploadCrashReports(deps: UploadDeps): Promise<number> {
  const native = parseNativeReports(await deps.takeNativeReports().catch(() => '[]'));
  queueCrashes(deps.storage, native);
  const reports = queuedCrashes(deps.storage).slice(-MAX_BATCH);
  if (reports.length === 0) {
    return 0;
  }
  try {
    const response = await fetchWithTimeout(
      `${deps.apiBaseUrl}/api/v1/crash-reports`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reports }),
      },
      UPLOAD_TIMEOUT_MS,
      deps.fetchFn,
    );
    // 400: the server will never accept these reports, so do not retry them forever.
    if (response.ok || response.status === 400) {
      deps.storage.remove(CRASH_QUEUE_KEY);
      return response.ok ? reports.length : 0;
    }
  } catch {
    // Offline or server down: keep the queue.
  }
  return 0;
}

interface ErrorUtilsLike {
  getGlobalHandler(): (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void;
}

/**
 * Queues every uncaught JavaScript error, then lets React Native handle it as before (a fatal
 * error still ends the app, which is safer than running on in a broken state).
 */
export function installGlobalErrorHandler(
  errorUtils: ErrorUtilsLike | undefined,
  storage: KeyValueStore,
  info: () => DeviceInfo,
  now: () => number = Date.now,
): void {
  if (!errorUtils) {
    return;
  }
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    try {
      queueCrashes(storage, [reportFor(error, 'js', isFatal === true, info(), now())]);
    } catch {
      // Never let reporting hide the original error.
    }
    previous(error, isFatal);
  });
}
