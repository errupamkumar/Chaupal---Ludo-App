import { isValidSeed } from './rng';
import { newOfflineSeed } from './seed';

describe('offline seeds', () => {
  it('uses the platform CSPRNG when available', () => {
    const source = { getRandomValues: (a: Uint8Array) => a.fill(0xab) };
    expect(newOfflineSeed(source)).toBe('ab'.repeat(32));
  });

  it('uses the global crypto by default', () => {
    expect(isValidSeed(newOfflineSeed())).toBe(true);
  });

  it('falls back to a hashed seed without a CSPRNG, still well-formed and distinct', () => {
    const a = newOfflineSeed(null);
    const b = newOfflineSeed(null);
    expect(isValidSeed(a)).toBe(true);
    expect(a).not.toBe(b);
  });
});
