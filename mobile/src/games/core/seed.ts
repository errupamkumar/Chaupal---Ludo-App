/**
 * Seeds for offline games. Offline play needs no fairness guarantee (nothing it produces is trusted
 * by the server, ADR-0007), but the dice should still be unpredictable, so the seed comes from a
 * CSPRNG: the phone's SecureRandom through the app's native module, else the platform's
 * `crypto.getRandomValues`, else (tests, other platforms) a hashed fallback. Online matches always
 * use the server's seed.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import NativeChaupal from '../../core/native/NativeChaupal';

export interface CryptoLike {
  getRandomValues(array: Uint8Array): Uint8Array;
}

const SEED_BYTES = 32;
let fallbackCounter = 0;

/** Wraps a "random hex string" function (the native SecureRandom) as a CryptoLike. */
export function cryptoFromHex(randomHex: (bytes: number) => string): CryptoLike {
  return {
    getRandomValues(array: Uint8Array): Uint8Array {
      const hex = randomHex(array.length);
      if (!new RegExp(`^[0-9a-f]{${array.length * 2}}$`).test(hex)) {
        throw new Error('native random source returned a malformed value');
      }
      array.set(hexToBytes(hex));
      return array;
    },
  };
}

/** The best CSPRNG this device offers, or undefined. */
function platformCrypto(): CryptoLike | undefined {
  const native = NativeChaupal;
  if (native && typeof native.randomHex === 'function') {
    return cryptoFromHex(bytes => native.randomHex(bytes));
  }
  return (globalThis as { crypto?: CryptoLike }).crypto;
}

function fallbackSeed(): string {
  fallbackCounter += 1;
  // eslint-disable-next-line no-restricted-properties -- offline-only entropy fallback, hashed
  const entropy = `${Date.now()}:${Math.random()}:${fallbackCounter}`;
  return bytesToHex(sha256(utf8ToBytes(entropy)));
}

/** `null` forces the fallback (tests); omitted means the platform's CSPRNG, if any. */
export function newOfflineSeed(cryptoSource?: CryptoLike | null): string {
  const source = cryptoSource === undefined ? platformCrypto() : cryptoSource;
  if (source?.getRandomValues) {
    try {
      return bytesToHex(source.getRandomValues(new Uint8Array(SEED_BYTES)));
    } catch {
      return fallbackSeed();
    }
  }
  return fallbackSeed();
}
