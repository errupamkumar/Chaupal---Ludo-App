import { drawWord, rollDie } from './rng';
import type { RngState } from './rng';
import { readSpecJson } from './rulesSpec.test-helpers';

interface Vector {
  seed: string;
  words: number[];
  dice: number[];
  counterAfterDice: number;
}

const { vectors } = readSpecJson<{ vectors: Vector[] }>('rng', 'vectors.json');

describe('ADR-0007 RNG conformance with rules-spec/rng/vectors.json', () => {
  it.each(vectors.map(v => [v.seed.slice(0, 8), v] as const))(
    'seed %s reproduces the reference words and dice',
    (_, vector) => {
      let rng: RngState = { seed: vector.seed, counter: 0 };
      const words = vector.words.map(() => {
        const [word, next] = drawWord(rng);
        rng = next;
        return word;
      });
      expect(words).toEqual(vector.words);

      let diceRng: RngState = { seed: vector.seed, counter: 0 };
      const dice = vector.dice.map(() => {
        const [value, next] = rollDie(diceRng);
        diceRng = next;
        return value;
      });
      expect(dice).toEqual(vector.dice);
      expect(diceRng.counter).toBe(vector.counterAfterDice);
    },
  );
});
