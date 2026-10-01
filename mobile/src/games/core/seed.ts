/**
 * Seeds for offline games. Offline play needs no fairness guarantee (nothing it produces is trusted
 * by the server, ADR-0007), so a platform CSPRNG is used when available and a hashed fallback
 * otherwise. Online matches always use the server's seed.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

interface CryptoLike {
  getRandomValues(array: Uint8Array): Uint8Array;
}

let fallbackCounter = 0;

/** `null` forces the fallback (tests); omitted means the platform's crypto, if any. */
export function newOfflineSeed(cryptoSource?: CryptoLike | null): string {
  const source =
    cryptoSource === undefined ? (globalThis as { crypto?: CryptoLike }).crypto : cryptoSource;
  if (source?.getRandomValues) {
    return bytesToHex(source.getRandomValues(new Uint8Array(32)));
  }
  fallbackCounter += 1;
  // eslint-disable-next-line no-restricted-properties -- offline-only entropy fallback, hashed
  const entropy = `${Date.now()}:${Math.random()}:${fallbackCounter}`;
  return bytesToHex(sha256(utf8ToBytes(entropy)));
}
