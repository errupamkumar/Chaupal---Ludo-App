import { isValidSeed } from './rng';
import { cryptoFromHex, newOfflineSeed } from './seed';

describe('offline seeds', () => {
  it('uses the platform CSPRNG when available', () => {
    const source = { getRandomValues: (a: Uint8Array) => a.fill(0xab) };
    expect(newOfflineSeed(source)).toBe('ab'.repeat(32));
  });

  it('uses the best platform source by default', () => {
    expect(isValidSeed(newOfflineSeed())).toBe(true);
  });

  it('falls back to a hashed seed without a CSPRNG, still well-formed and distinct', () => {
    const a = newOfflineSeed(null);
    const b = newOfflineSeed(null);
    expect(isValidSeed(a)).toBe(true);
    expect(a).not.toBe(b);
  });

  it('turns the native SecureRandom hex into seed bytes (P1-3)', () => {
    const asked: number[] = [];
    const native = cryptoFromHex(bytes => {
      asked.push(bytes);
      return '0f'.repeat(bytes);
    });
    expect(newOfflineSeed(native)).toBe('0f'.repeat(32));
    expect(asked).toEqual([32]);
  });

  it('never trusts a malformed native value: falls back to a valid seed', () => {
    for (const bad of ['', 'zz'.repeat(32), 'AB'.repeat(32), '0f'.repeat(31), '0f'.repeat(33)]) {
      const seed = newOfflineSeed(cryptoFromHex(() => bad));
      expect(isValidSeed(seed)).toBe(true);
      expect(seed).not.toBe(bad);
    }
  });

  it('falls back when the native source throws', () => {
    const broken = cryptoFromHex(() => {
      throw new Error('module gone');
    });
    expect(isValidSeed(newOfflineSeed(broken))).toBe(true);
  });
});
