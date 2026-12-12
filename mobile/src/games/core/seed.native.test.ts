import { isValidSeed } from './rng';

const mockRandomHex = jest.fn((bytes: number) => 'c3'.repeat(bytes));
jest.mock('../../core/native/NativeChaupal', () => ({
  __esModule: true,
  default: { randomHex: (bytes: number) => mockRandomHex(bytes) },
}));

describe('offline seeds on a phone (P1-3)', () => {
  it('take their bytes from the native SecureRandom by default', () => {
    const { newOfflineSeed } = require('./seed') as typeof import('./seed');
    const seed = newOfflineSeed();
    expect(seed).toBe('c3'.repeat(32));
    expect(isValidSeed(seed)).toBe(true);
    expect(mockRandomHex).toHaveBeenCalledWith(32);
  });
});
