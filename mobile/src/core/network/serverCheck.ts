/** "Test connection" in Settings: whether a game server answers its public ping in time. */
import { endpoints } from './endpoints';

export const CHECK_TIMEOUT_MS = 4000;

/** Fetch with a deadline: React Native's fetch has none, so a dead server would hang forever. */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** True when `${baseUrl}/api/v1/ping` answers 2xx; null means the built-in server. */
export async function checkServer(
  baseUrl: string | null,
  fetchFn: typeof fetch = fetch,
  timeoutMs = CHECK_TIMEOUT_MS,
): Promise<boolean> {
  const base = baseUrl ?? endpoints.apiBaseUrl;
  try {
    const response = await fetchWithTimeout(
      `${base}/api/v1/ping`,
      { method: 'GET' },
      timeoutMs,
      fetchFn,
    );
    return response.ok;
  } catch {
    return false;
  }
}
