// Regenerates rules-spec/rng/vectors.json:  node rules-spec/tools/rng-vectors.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { drawWord, dice } from './rng.mjs';

const seeds = [
  '0'.repeat(64),
  'f'.repeat(64),
  createHash('sha256').update('chaupal').digest('hex'),
  createHash('sha256').update('ludo').digest('hex'),
];

const vectors = seeds.map(seed => {
  let rng = { seed, counter: 0 };
  const words = [];
  for (let i = 0; i < 24; i++) ({ word: words[i], rng } = drawWord(rng));
  let d = { seed, counter: 0 };
  const diceValues = [];
  for (let i = 0; i < 24; i++) ({ value: diceValues[i], rng: d } = dice(d));
  return { seed, words, dice: diceValues, counterAfterDice: d.counter };
});

const out = new URL('../rng/vectors.json', import.meta.url);
writeFileSync(out, JSON.stringify({ version: 1, vectors }, null, 2) + '\n');
console.log(`wrote ${vectors.length} vectors`);
