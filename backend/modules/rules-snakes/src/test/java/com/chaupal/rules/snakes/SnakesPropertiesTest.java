package com.chaupal.rules.snakes;

import static com.chaupal.rules.snakes.SnakesFixtures.RULES;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.rules.IllegalMoveException;
import com.chaupal.rules.snakes.SnakesConfig.EndCondition;
import com.chaupal.rules.snakes.SnakesConfig.Jump;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;
import org.junit.jupiter.api.Tag;

/** Invariants over random games (FR-05, CR-8). */
@Tag("FR-05")
class SnakesPropertiesTest {

  private static final int MAX_PLIES = 50_000;

  @Provide
  Arbitrary<SnakesConfig> configs() {
    return Combinators.combine(
            Arbitraries.of("classic", "jungle", "temple"),
            Arbitraries.integers().between(2, 4),
            Arbitraries.of(true, false).list().ofSize(2),
            Arbitraries.of(EndCondition.class))
        .as(
            (board, players, flags, end) -> {
              SnakesConfig preset = SnakesFixtures.preset(board);
              return new SnakesConfig(
                  players, preset.ladders(), preset.snakes(), flags.get(0), flags.get(1), end);
            });
  }

  @Provide
  Arbitrary<String> seeds() {
    return Arbitraries.bytes().array(byte[].class).ofSize(32).map(HexFormat.of()::formatHex);
  }

  @Property(tries = 100)
  void everyGameEndsWithValidPositionsAndACompleteRanking(
      @ForAll("configs") SnakesConfig config, @ForAll("seeds") String seed) {
    Set<Integer> starts =
        Stream.concat(config.ladders().stream(), config.snakes().stream())
            .map(Jump::from)
            .collect(Collectors.toSet());
    SnakesState state = RULES.initialState(config, seed);
    int plies = 0;
    while (!RULES.isTerminal(state) && plies++ < MAX_PLIES) {
      for (int player = 0; player < config.players(); player++) {
        assertThat(RULES.legalMoves(state, player)).hasSize(player == state.current() ? 1 : 0);
      }
      state = RULES.apply(state, new SnakesMove.Roll()).state();
      assertThat(state.positions()).allSatisfy(p -> assertThat(p).isBetween(0, 100));
      assertThat(state.positions()).noneMatch(starts::contains);
    }
    assertThat(RULES.isTerminal(state)).isTrue();
    assertThat(RULES.result(state).ranking())
        .containsExactlyInAnyOrderElementsOf(IntStream.range(0, config.players()).boxed().toList());
    SnakesState over = state;
    assertThatThrownBy(() -> RULES.apply(over, new SnakesMove.Roll()))
        .isInstanceOf(IllegalMoveException.class);
  }

  @Property(tries = 20)
  void resultIsOnlyAvailableWhenTheGameIsOver(@ForAll("seeds") String seed) {
    SnakesState state = RULES.initialState(SnakesFixtures.preset("classic"), seed);
    assertThatThrownBy(() -> RULES.result(state)).isInstanceOf(IllegalStateException.class);
    assertThat(RULES.playerCount(state.config())).isEqualTo(4);
    assertThat(SnakesRules.jumpAt(state.config(), 1)).contains(new Jump(1, 38));
    assertThat(SnakesRules.jumpAt(state.config(), 2)).isEmpty();
    assertThat(List.of(RULES.types().move())).containsExactly(SnakesMove.class);
  }
}
