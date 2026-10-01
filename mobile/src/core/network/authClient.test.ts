import { createMemoryStore, readJson } from '../storage/kvStore';
import { AuthClient, AuthError, SESSION_KEY, type Session } from './authClient';

function tokens(id: string) {
  return { playerId: id, accessToken: `a-${id}`, refreshToken: `r-${id}`, expiresIn: 900 };
}

function fakeFetch(responses: Array<{ status: number; body?: unknown } | 'offline'>) {
  const calls: Array<{ url: string; body?: string }> = [];
  const fn = jest.fn(async (url: string, init?: { body?: string }) => {
    calls.push({ url, body: init?.body });
    const next = responses.shift();
    if (!next || next === 'offline') {
      throw new TypeError('Network request failed');
    }
    return {
      ok: next.status >= 200 && next.status < 300,
      status: next.status,
      json: async () => next.body,
    } as Response;
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe('FR-01 guest sign-in client', () => {
  it('signs in as a guest the first time and stores the session', async () => {
    const storage = createMemoryStore();
    const { fn, calls } = fakeFetch([{ status: 201, body: tokens('p1') }]);
    const session = await new AuthClient('http://api', storage, fn, () => 1_000).session();

    expect(calls[0]?.url).toBe('http://api/api/v1/auth/guest');
    expect(session).toEqual({
      playerId: 'p1',
      accessToken: 'a-p1',
      refreshToken: 'r-p1',
      expiresAt: 901_000,
    });
    expect(readJson<Session>(storage, SESSION_KEY)).toEqual(session);
  });

  it('reuses a stored session that is still valid', async () => {
    const storage = createMemoryStore();
    const { fn } = fakeFetch([{ status: 201, body: tokens('p1') }]);
    const client = new AuthClient('http://api', storage, fn, () => 1_000);
    await client.session();
    await client.session();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('refreshes a session close to expiry and keeps the same account', async () => {
    const storage = createMemoryStore();
    let now = 0;
    const { fn, calls } = fakeFetch([
      { status: 201, body: tokens('p1') },
      { status: 200, body: { ...tokens('p1'), refreshToken: 'r-next' } },
    ]);
    const client = new AuthClient('http://api', storage, fn, () => now);
    await client.session();
    now = 870_000; // 30 s before expiry
    const refreshed = await client.session();

    expect(calls[1]).toEqual({
      url: 'http://api/api/v1/auth/refresh',
      body: JSON.stringify({ refreshToken: 'r-p1' }),
    });
    expect(refreshed.refreshToken).toBe('r-next');
  });

  it('starts a new guest when the refresh token was revoked', async () => {
    const storage = createMemoryStore();
    let now = 0;
    const { fn } = fakeFetch([
      { status: 201, body: tokens('p1') },
      { status: 401 },
      { status: 201, body: tokens('p2') },
    ]);
    const client = new AuthClient('http://api', storage, fn, () => now);
    await client.session();
    now = 10_000_000;
    expect((await client.session()).playerId).toBe('p2');
  });

  it('reports an unreachable server and server errors', async () => {
    const offline = new AuthClient('http://api', createMemoryStore(), fakeFetch(['offline']).fn);
    await expect(offline.session()).rejects.toThrow(AuthError);

    const failing = new AuthClient(
      'http://api',
      createMemoryStore(),
      fakeFetch([{ status: 503 }]).fn,
    );
    await expect(failing.session()).rejects.toMatchObject({ status: 503 });
  });

  it('does not hide non-auth refresh failures', async () => {
    const storage = createMemoryStore();
    let now = 0;
    const { fn } = fakeFetch([{ status: 201, body: tokens('p1') }, { status: 500 }]);
    const client = new AuthClient('http://api', storage, fn, () => now);
    await client.session();
    now = 10_000_000;
    await expect(client.session()).rejects.toMatchObject({ status: 500 });
  });

  it('forgets the session on sign-out', async () => {
    const storage = createMemoryStore();
    const client = new AuthClient(
      'http://api',
      storage,
      fakeFetch([{ status: 201, body: tokens('p') }]).fn,
    );
    await client.session();
    client.signOut();
    expect(storage.getString(SESSION_KEY)).toBeUndefined();
  });

  it('shares one sign-in between parallel callers (no self-inflicted token reuse)', async () => {
    const { fn } = fakeFetch([{ status: 201, body: tokens('p1') }]);
    const client = new AuthClient('http://api', createMemoryStore(), fn, () => 1_000);
    const [a, b] = await Promise.all([client.session(), client.session()]);
    expect(a).toEqual(b);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
