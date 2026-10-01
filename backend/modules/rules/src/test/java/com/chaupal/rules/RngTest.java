package com.chaupal.rules;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.constraints.LongRange;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("CR-8")
class RngTest {

  private static final String SEED = "a".repeat(64);

  @Test
  void rejectsMalformedSeeds() {
    assertThatIllegalArgumentException().isThrownBy(() -> Rng.of("abc"));
    assertThatIllegalArgumentException().isThrownBy(() -> Rng.of("A".repeat(64)));
    assertThatIllegalArgumentException().isThrownBy(() -> Rng.of("g".repeat(64)));
  }

  @Test
  void rejectsNegativeCounter() {
    assertThatIllegalArgumentException().isThrownBy(() -> new Rng(SEED, -1));
  }

  @Test
  void rejectsOutOfRangeBounds() {
    Rng rng = Rng.of(SEED);
    assertThatIllegalArgumentException().isThrownBy(() -> rng.uniform(0));
    assertThatIllegalArgumentException().isThrownBy(() -> rng.uniform((1L << 32) + 1));
  }

  @Test
  void newSeedsAreWellFormedAndDistinct() {
    String first = Rng.newSeed();
    assertThat(first).matches("[0-9a-f]{64}");
    assertThat(Rng.newSeed()).isNotEqualTo(first);
  }

  @Test
  void wordsCrossBlockBoundaries() {
    Rng rng = new Rng(SEED, 7);
    Rng.Draw last = rng.nextWord();
    Rng.Draw first = last.next().nextWord();
    assertThat(last.next().counter()).isEqualTo(8);
    assertThat(first.next().counter()).isEqualTo(9);
    assertThat(first.value()).isNotEqualTo(last.value());
  }

  /** With n = 2^31 + 1 about half of all words are rejected, exercising rejection sampling. */
  @Test
  void rejectionSamplingSkipsWordsAtOrAboveTheLimit() {
    long n = (1L << 31) + 1;
    long limit = (1L << 32) - ((1L << 32) % n);
    Rng rng = Rng.of(SEED);
    boolean sawRejection = false;
    for (int i = 0; i < 64; i++) {
      Rng.Draw expected = rng.nextWord();
      while (expected.value() >= limit) {
        sawRejection = true;
        expected = expected.next().nextWord();
      }
      Rng.Draw actual = rng.uniform(n);
      assertThat(actual.value()).isEqualTo(expected.value() % n);
      assertThat(actual.next()).isEqualTo(expected.next());
      rng = actual.next();
    }
    assertThat(sawRejection).isTrue();
  }

  @Property(tries = 200)
  void uniformStaysInRange(
      @ForAll @LongRange(min = 1, max = 1L << 32) long n,
      @ForAll @LongRange(min = 0, max = 1_000) long counter) {
    Rng.Draw draw = new Rng(SEED, counter).uniform(n);
    assertThat(draw.value()).isBetween(0L, n - 1);
    assertThat(draw.next().counter()).isGreaterThan(counter);
  }

  @Property(tries = 200)
  void diceAreBetweenOneAndSix(@ForAll @LongRange(min = 0, max = 10_000) long counter) {
    assertThat(new Rng(SEED, counter).rollDie().value()).isBetween(1L, 6L);
  }
}
