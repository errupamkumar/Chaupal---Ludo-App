import {
  RELEASE_ENDPOINTS,
  devEndpoints,
  endpoints,
  endpointsFor,
  endpointsForServer,
  hostOf,
  onlineAvailableFor,
  resolveEndpoints,
} from './endpoints';

describe('backend endpoints', () => {
  it('reads the host from the bundle URL', () => {
    expect(hostOf('http://192.168.1.5:8081/index.bundle?platform=android')).toBe('192.168.1.5');
    expect(hostOf('http://10.0.2.2:8081/index.bundle')).toBe('10.0.2.2');
    expect(hostOf(undefined)).toBeNull();
    expect(hostOf('file:///data/index.bundle')).toBeNull();
  });

  it('uses the Metro host in development, so real phones on the same Wi-Fi work', () => {
    expect(resolveEndpoints(true, 'http://192.168.1.5:8081/index.bundle')).toEqual(
      devEndpoints('192.168.1.5'),
    );
    expect(devEndpoints('192.168.1.5')).toEqual({
      apiBaseUrl: 'http://192.168.1.5:8080',
      realtimeUrl: 'ws://192.168.1.5:8085/ws/v1',
    });
  });

  it('keeps localhost for USB phones (adb reverse) and falls back to the emulator host', () => {
    expect(resolveEndpoints(true, 'http://localhost:8081/index.bundle')).toEqual(
      devEndpoints('localhost'),
    );
    expect(resolveEndpoints(true, null)).toEqual(devEndpoints('10.0.2.2'));
  });

  it('uses TLS-only endpoints in release builds', () => {
    const release = resolveEndpoints(false, 'http://192.168.1.5:8081/index.bundle');
    expect(release).toBe(RELEASE_ENDPOINTS);
    expect(release.apiBaseUrl.startsWith('https://')).toBe(true);
    expect(release.realtimeUrl.startsWith('wss://')).toBe(true);
  });

  it('maps a server address to its API and realtime endpoints', () => {
    expect(endpointsForServer('http://192.168.1.5')).toEqual(devEndpoints('192.168.1.5'));
    expect(endpointsForServer('http://192.168.1.5:8080')).toEqual(devEndpoints('192.168.1.5'));
    expect(endpointsForServer('https://play.example.in')).toEqual({
      apiBaseUrl: 'https://play.example.in',
      realtimeUrl: 'wss://play.example.in/ws/v1',
    });
    expect(endpointsForServer('http://10.0.0.7:9000')).toEqual({
      apiBaseUrl: 'http://10.0.0.7:9000',
      realtimeUrl: 'ws://10.0.0.7:9000/ws/v1',
    });
    expect(() => endpointsForServer('ftp://x')).toThrow(RangeError);
  });

  it('prefers the server chosen in Settings, then the one built into the app', () => {
    expect(endpointsFor('http://192.168.1.9:8080')).toEqual(devEndpoints('192.168.1.9'));
    expect(endpointsFor(null)).toBe(endpoints);
    expect(endpointsFor('garbage')).toBe(endpoints);
    expect(resolveEndpoints(false, null, 'http://192.168.1.2:8080')).toEqual(
      devEndpoints('192.168.1.2'),
    );
  });

  it('offers online play in development or when a server is built in, never otherwise', () => {
    expect(onlineAvailableFor(true, '')).toBe(true);
    expect(onlineAvailableFor(false, 'https://api.example.in')).toBe(true);
    // Store build without a server: offline-only release 1.0.
    expect(onlineAvailableFor(false, '')).toBe(false);
  });
});
