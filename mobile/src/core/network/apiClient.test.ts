import { createMemoryStore } from '../storage/kvStore';
import { ApiClient, ApiError } from './apiClient';
import { AuthClient } from './authClient';

const tokens = (id: string) => ({
  playerId: id,
  accessToken: `a-${id}`,
  refreshToken: 'r',
  expiresIn: 900,
});

function respond(status: number, body: unknown = {}): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

function clientWith(fetchFn: jest.Mock) {
  const fn = fetchFn as unknown as typeof fetch;
  const auth = new AuthClient('http://api', createMemoryStore(), fn);
  return new ApiClient(() => auth, fn);
}

describe('signed-in REST client', () => {
  it('retries once with a new guest session when the token is refused', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(respond(201, tokens('one')))
      .mockResolvedValueOnce(respond(401))
      .mockResolvedValueOnce(respond(201, tokens('two')))
      .mockResolvedValueOnce(respond(200, { coins: 5 }));
    await expect(clientWith(fetchFn).get('/api/v1/wallet')).resolves.toEqual({ coins: 5 });
    expect(fetchFn.mock.calls[3][1].headers.Authorization).toBe('Bearer a-two');
  });

  it('reports server errors with their status', async () => {
    const failing = jest
      .fn()
      .mockResolvedValueOnce(respond(201, tokens('x')))
      .mockResolvedValue(respond(500));
    await expect(clientWith(failing).post('/x', { a: 1 })).rejects.toMatchObject({ status: 500 });
  });

  it('reports an unreachable server, both for sign-in and for the call', async () => {
    const offline = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    await expect(clientWith(offline).put('/x', {})).rejects.toBeInstanceOf(ApiError);

    const dropped = jest
      .fn()
      .mockResolvedValueOnce(respond(201, tokens('y')))
      .mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(clientWith(dropped).get('/y')).rejects.toThrow('server unreachable');
  });
});
