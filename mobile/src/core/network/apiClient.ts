/**
 * Signed-in REST calls (wallet, daily reward, leaderboard, profile) with the access token from the
 * guest session, a timeout on every request, and one retry with a fresh session if the server says
 * the token is no longer valid.
 */
import type { AuthClient } from './authClient';
import { fetchWithTimeout } from './http';

export const API_TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export class ApiClient {
  constructor(
    private readonly auth: () => AuthClient,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  get<T>(path: string): Promise<T> {
    return this.call<T>('GET', path, undefined, true);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.call<T>('POST', path, body, true);
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.call<T>('PUT', path, body, true);
  }

  private async call<T>(
    method: string,
    path: string,
    body: unknown,
    retryOnUnauthorised: boolean,
  ): Promise<T> {
    const auth = this.auth();
    let token: string;
    try {
      token = await auth.accessToken();
    } catch {
      throw new ApiError('server unreachable');
    }
    let response: Response;
    try {
      response = await fetchWithTimeout(
        `${auth.baseUrl}${path}`,
        {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        },
        API_TIMEOUT_MS,
        this.fetchFn,
      );
    } catch {
      throw new ApiError('server unreachable');
    }
    if (response.status === 401 && retryOnUnauthorised) {
      auth.signOut(); // the account behind the token is gone (e.g. a fresh server): start again
      return this.call<T>(method, path, body, false);
    }
    if (!response.ok) {
      throw new ApiError(`request failed (${response.status})`, response.status);
    }
    return (await response.json()) as T;
  }
}
