package com.chaupal.rules.ludo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.rules.GameRegistry;
import com.chaupal.rules.GameRules;
import com.chaupal.rules.InvalidConfigException;
import com.chaupal.rules.ludo.LudoConfig.EndCondition;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

@Tag("FR-03")
class LudoConfigTest {

  private static final List<Integer> STARS = List.of(0, 8, 13, 21, 26, 34, 39, 47);

  private static LudoConfig config(
      int players, int tokens, List<Integer> entry, int forfeit, List<Integer> safe) {
    return new LudoConfig(
        players,
        tokens,
        entry,
        true,
        forfeit,
        true,
        true,
        safe,
        EndCondition.FIRST_FINISHER,
        false);
  }

  @Test
  void teamPlayNeedsFourPlayers() {
    assertThatThrownBy(
            () ->
                new LudoConfig(
                    2,
                    2,
                    List.of(6),
                    true,
                    3,
                    true,
                    true,
                    STARS,
                    EndCondition.FIRST_FINISHER,
                    true))
        .isInstanceOf(InvalidConfigException.class)
        .hasMessageContaining("4 players");
  }

  @Test
  void partnersSitOppositeInTeamPlay() {
    LudoConfig team = LudoFixtures.preset("team");
    assertThat(List.of(0, 1, 2, 3).stream().map(team::partnerOf).toList())
        .containsExactly(2, 3, 0, 1);
    assertThat(LudoFixtures.preset("classic").partnerOf(0)).isEqualTo(-1);
  }

  @Test
  void acceptsTheSharedPresets() {
    assertThat(LudoFixtures.preset("quick").tokensPerPlayer()).isEqualTo(2);
    assertThat(LudoFixtures.preset("classic").endCondition()).isEqualTo(EndCondition.ALL_BUT_ONE);
  }

  static Stream<Object[]> invalidConfigs() {
    return Stream.of(
        new Object[] {"1 player", (Runnable) () -> config(1, 2, List.of(6), 3, STARS)},
        new Object[] {"5 players", (Runnable) () -> config(5, 2, List.of(6), 3, STARS)},
        new Object[] {"0 tokens", (Runnable) () -> config(2, 0, List.of(6), 3, STARS)},
        new Object[] {"5 tokens", (Runnable) () -> config(2, 5, List.of(6), 3, STARS)},
        new Object[] {"no entry rolls", (Runnable) () -> config(2, 2, List.of(), 3, STARS)},
        new Object[] {"entry roll 0", (Runnable) () -> config(2, 2, List.of(0), 3, STARS)},
        new Object[] {"entry roll 7", (Runnable) () -> config(2, 2, List.of(7), 3, STARS)},
        new Object[] {"duplicate rolls", (Runnable) () -> config(2, 2, List.of(6, 6), 3, STARS)},
        new Object[] {"forfeit -1", (Runnable) () -> config(2, 2, List.of(6), -1, STARS)},
        new Object[] {"forfeit 7", (Runnable) () -> config(2, 2, List.of(6), 7, STARS)},
        new Object[] {"safe -1", (Runnable) () -> config(2, 2, List.of(6), 3, List.of(-1))},
        new Object[] {"safe 52", (Runnable) () -> config(2, 2, List.of(6), 3, List.of(52))},
        new Object[] {"unwinnable", (Runnable) () -> config(2, 2, List.of(6), 1, STARS)});
  }

  @ParameterizedTest(name = "rejects {0}")
  @MethodSource("invalidConfigs")
  void rejectsInvalidHouseRules(String name, Runnable construct) {
    assertThatThrownBy(construct::run).isInstanceOf(InvalidConfigException.class);
  }

  @Test
  void acceptsBoundaryValues() {
    assertThat(config(4, 4, List.of(1, 6), 1, List.of(0, 51)).players()).isEqualTo(4);
    assertThat(config(2, 1, List.of(6), 0, List.of()).tokensPerPlayer()).isEqualTo(1);
    assertThat(config(3, 2, List.of(6), 6, STARS).forfeitAfterConsecutiveSixes()).isEqualTo(6);
  }

  @Test
  @Tag("FR-21")
  void isDiscoveredThroughTheGameRegistry() {
    GameRegistry registry = GameRegistry.discover(getClass().getClassLoader());

    assertThat(registry.ids()).contains(LudoRules.ID);
    GameRules<?, ?, ?, ?, ?> ludo = registry.find(LudoRules.ID).orElseThrow();
    assertThat(ludo.types().config()).isEqualTo(LudoConfig.class);
    assertThat(ludo.types().move()).isEqualTo(LudoMove.class);
    assertThat(ludo.types().event()).isEqualTo(LudoEvent.class);
    assertThat(ludo.types().state()).isEqualTo(LudoState.class);
    assertThat(ludo.types().result()).isEqualTo(LudoResult.class);
    assertThat(new LudoRules().playerCount(LudoFixtures.preset("classic"))).isEqualTo(4);
  }
}
