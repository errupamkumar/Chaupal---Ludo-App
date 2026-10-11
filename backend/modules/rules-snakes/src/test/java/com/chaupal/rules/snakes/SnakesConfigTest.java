package com.chaupal.rules.snakes;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.rules.InvalidConfigException;
import com.chaupal.rules.snakes.SnakesConfig.EndCondition;
import com.chaupal.rules.snakes.SnakesConfig.Jump;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Boundaries of the house-rule validation (RULES.md §2). */
@Tag("FR-05")
class SnakesConfigTest {

  private static SnakesConfig config(List<Jump> ladders, List<Jump> snakes) {
    return new SnakesConfig(2, ladders, snakes, true, true, EndCondition.FIRST_FINISHER);
  }

  @ParameterizedTest(name = "ladder {0}->{1} valid={2}")
  @CsvSource({
    "1, 2, true",
    "99, 100, true",
    "0, 5, false",
    "100, 100, false",
    "50, 50, false",
    "50, 101, false"
  })
  void ladderBounds(int from, int to, boolean valid) {
    check(() -> config(List.of(new Jump(from, to)), List.of()), valid);
  }

  @ParameterizedTest(name = "snake {0}->{1} valid={2}")
  @CsvSource({
    "2, 1, true",
    "99, 1, true",
    "1, 1, false",
    "100, 5, false",
    "50, 50, false",
    "50, 0, false"
  })
  void snakeBounds(int from, int to, boolean valid) {
    check(() -> config(List.of(), List.of(new Jump(from, to))), valid);
  }

  @ParameterizedTest(name = "{0} players valid={1}")
  @CsvSource({"1, false", "2, true", "4, true", "5, false"})
  void playerBounds(int players, boolean valid) {
    check(
        () -> new SnakesConfig(players, List.of(), List.of(), true, true, EndCondition.ALL_BUT_ONE),
        valid);
  }

  @Test
  void allowsThirtyJumpsButNotThirtyOne() {
    List<Jump> thirty =
        IntStream.range(0, 30).mapToObj(i -> new Jump(2 * i + 1, 2 * i + 2)).toList();
    assertThatCode(() -> config(thirty, List.of())).doesNotThrowAnyException();
    List<Jump> thirtyOne =
        IntStream.range(0, 31).mapToObj(i -> new Jump(2 * i + 1, 2 * i + 2)).toList();
    assertThatThrownBy(() -> config(thirtyOne, List.of()))
        .isInstanceOf(InvalidConfigException.class);
  }

  private static void check(Runnable build, boolean valid) {
    if (valid) {
      assertThatCode(build::run).doesNotThrowAnyException();
    } else {
      assertThatThrownBy(build::run).isInstanceOf(InvalidConfigException.class);
    }
  }
}
