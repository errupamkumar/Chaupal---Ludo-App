// Reference implementation of rules-spec/rng/RNG.md using Node's built-in crypto.
// Independent of both engines; used only by the tools in this folder.
import { createHmac } from 'node:crypto';

const TWO_32 = 2 ** 32;

export function drawWord(rng) {
  const block = Math.floor(rng.counter / 8);
  const index = rng.counter % 8;
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(block));
  const bytes = createHmac('sha256', Buffer.from(rng.seed, 'hex')).update(message).digest();
  return { word: bytes.readUInt32BE(4 * index), rng: { seed: rng.seed, counter: rng.counter + 1 } };
}

export function uniform(rng, n) {
  const limit = TWO_32 - (TWO_32 % n);
  let state = rng;
  for (;;) {
    const { word, rng: next } = drawWord(state);
    state = next;
    if (word < limit) return { value: word % n, rng: state };
  }
}

export function dice(rng) {
  const { value, rng: next } = uniform(rng, 6);
  return { value: value + 1, rng: next };
}
