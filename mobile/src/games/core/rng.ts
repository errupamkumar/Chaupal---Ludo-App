/**
 * HMAC-SHA256 counter-mode RNG, as specified in rules-spec/rng/RNG.md (ADR-0007).
 * The RNG state is plain data carried inside the game state, so engines stay pure.
 */
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { hexToBytes } from '@noble/hashes/utils.js';

export interface RngState {
  readonly seed: string;
  readonly counter: number;
}

const WORDS_PER_BLOCK = 8;
const TWO_32 = 2 ** 32;
const SEED_PATTERN = /^[0-9a-f]{64}$/;

export function isValidSeed(seed: string): boolean {
  return SEED_PATTERN.test(seed);
}

/** uint64 big-endian, written as two 32-bit halves (no BigInt needed; block < 2^53). */
function blockMessage(block: number): Uint8Array {
  const message = new Uint8Array(8);
  const view = new DataView(message.buffer);
  view.setUint32(0, Math.floor(block / TWO_32), false);
  view.setUint32(4, block % TWO_32, false);
  return message;
}

/**
 * Memo of the last computed block. Words are drawn sequentially, so one block serves 8 draws.
 * It caches a pure function's output only; results are identical with or without it.
 */
let lastBlock: { seed: string; block: number; bytes: Uint8Array } | undefined;

function blockBytes(seed: string, block: number): Uint8Array {
  if (lastBlock?.seed === seed && lastBlock.block === block) {
    return lastBlock.bytes;
  }
  const bytes = hmac(sha256, hexToBytes(seed), blockMessage(block));
  lastBlock = { seed, block, bytes };
  return bytes;
}

/** Draws the next unsigned 32-bit word. */
export function drawWord(rng: RngState): [number, RngState] {
  const block = Math.floor(rng.counter / WORDS_PER_BLOCK);
  const index = rng.counter % WORDS_PER_BLOCK;
  const bytes = blockBytes(rng.seed, block);
  const word = new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  ).getUint32(4 * index, false);
  return [word, { seed: rng.seed, counter: rng.counter + 1 }];
}

/** Uniform integer in [0, n) by rejection sampling. */
export function uniform(rng: RngState, n: number): [number, RngState] {
  if (!Number.isInteger(n) || n < 1 || n > TWO_32) {
    throw new RangeError(
      `uniform bound must be an integer in [1, 2^32], got ${n}`,
    );
  }
  const limit = TWO_32 - (TWO_32 % n);
  let state = rng;
  for (;;) {
    const [word, next] = drawWord(state);
    state = next;
    if (word < limit) {
      return [word % n, state];
    }
  }
}

/** A six-sided die: 1..6. */
export function rollDie(rng: RngState): [number, RngState] {
  const [value, next] = uniform(rng, 6);
  return [value + 1, next];
}
