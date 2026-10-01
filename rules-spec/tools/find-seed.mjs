// Finds a reproducible seed whose dice sequence starts with the given values.
//   node rules-spec/tools/find-seed.mjs 6 3 5
// Seeds are sha256("chaupal-fixture-<i>") for the smallest matching i, so results are stable.
import { createHash } from 'node:crypto';
import { dice } from './rng.mjs';

const wanted = process.argv.slice(2).map(Number);
if (wanted.length === 0 || wanted.some(v => !(v >= 1 && v <= 6))) {
  console.error('usage: find-seed.mjs <d1> [d2 ...]  (values 1..6)');
  process.exit(1);
}
for (let i = 0; i < 50_000_000; i++) {
  const seed = createHash('sha256').update(`chaupal-fixture-${i}`).digest('hex');
  let rng = { seed, counter: 0 };
  let ok = true;
  for (const w of wanted) {
    const r = dice(rng);
    if (r.value !== w) { ok = false; break; }
    rng = r.rng;
  }
  if (ok) {
    console.log(seed);
    process.exit(0);
  }
}
console.error('no seed found');
process.exit(1);
