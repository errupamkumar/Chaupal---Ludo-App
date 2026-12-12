/**
 * Guest sign-in and token refresh against the identity API (FR-01). The session is kept in local
 * storage so a returning player keeps the same guest account. Encrypting the stored refresh token
 * with the Android Keystore is tracked follow-up F-08.
 */
import { readJson, writeJson, type KeyValueStore } from '../storage/kvStore';
import { fetchWithTimeout } from './http';

export interface Session {
  readonly playerId: string;
  readonly accessToken: string;
  readonly refreshToken: string;
  /** Epoch milliseconds when the access token expires. */
  readonly expiresAt: number;
}

interface TokenResponse {
  playerId: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export class AuthError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'AuthError';
  }
}

export const SESSION_KEY = 'auth-session';
/** Sign-in gives up after this, so a dead server never leaves the player waiting forever. */
export const AUTH_TIMEOUT_MS = 10_000;

/** Sessions are kept per server: a guest account on one server means nothing on another. */
export function sessionKeyFor(baseUrl: string): string {
  return `${SESSION_KEY}:${baseUrl}`;
}
/** Refresh this long before expiry so a request never carries a token that is about to lapse. */
const REFRESH_MARGIN_MS = 60_000;

export class AuthClient {
  /** One sign-in or refresh at a time: parallel refreshes would look like token reuse. */
  private inFlight: Promise<Session> | null = null;

  constructor(
    private readonly base: string,
    private readonly storage: KeyValueStore,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
    private readonly sessionKey: string = SESSION_KEY,
  ) {}

  get baseUrl(): string {
    return this.base;
  }

  /** A valid access token for authenticated requests. */
  async accessToken(): Promise<string> {
    return (await this.session()).accessToken;
  }

  /** A valid session: the stored one, a refreshed one, or a new guest account. */
  session(): Promise<Session> {
    if (!this.inFlight) {
      this.inFlight = this.resolveSession().finally(() => {
        this.inFlight = null;
      });
    }
    return this.inFlight;
  }

  private async resolveSession(): Promise<Session> {
    const stored = readJson<Session>(this.storage, this.sessionKey);
    if (stored && stored.expiresAt - REFRESH_MARGIN_MS > this.now()) {
      return stored;
    }
    if (stored) {
      try {
        return await this.save(
          await this.post('/api/v1/auth/refresh', { refreshToken: stored.refreshToken }),
        );
      } catch (error) {
        if (!(error instanceof AuthError) || error.status !== 401) {
          throw error;
        }
        // The refresh token was revoked or expired: start again as a new guest.
      }
    }
    return this.save(await this.post('/api/v1/auth/guest', undefined));
  }

  signOut(): void {
    this.storage.remove(this.sessionKey);
  }

  private save(tokens: TokenResponse): Session {
    const session: Session = {
      playerId: tokens.playerId,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: this.now() + tokens.expiresIn * 1000,
    };
    writeJson(this.storage, this.sessionKey, session);
    return session;
  }

  private async post(path: string, body: unknown): Promise<TokenResponse> {
    let response: Response;
    try {
      response = await fetchWithTimeout(
        `${this.base}${path}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        },
        AUTH_TIMEOUT_MS,
        this.fetchFn,
      );
    } catch {
      throw new AuthError('server unreachable');
    }
    if (!response.ok) {
      throw new AuthError(`sign-in failed (${response.status})`, response.status);
    }
    return (await response.json()) as TokenResponse;
  }
}
