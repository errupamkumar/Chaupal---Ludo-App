package com.chaupal.rules;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class GameRulesTypesTest {

  @Test
  void appliedKeepsAnImmutableCopyOfTheEvents() {
    List<String> events = new ArrayList<>(List.of("rolled"));
    GameRules.Applied<String, String> applied = new GameRules.Applied<>("state", events);
    events.add("moved");

    assertThat(applied.events()).containsExactly("rolled");
    assertThatThrownBy(() -> applied.events().add("x"))
        .isInstanceOf(UnsupportedOperationException.class);
  }

  @Test
  void gameTypesExposeTheDataClasses() {
    GameRules.GameTypes<String, Integer, Long, Boolean, Double> types =
        new GameRules.GameTypes<>(
            String.class, Integer.class, Long.class, Boolean.class, Double.class);

    assertThat(types.config()).isEqualTo(String.class);
    assertThat(types.result()).isEqualTo(Double.class);
  }

  @Test
  void exceptionsCarryTheirMessage() {
    assertThat(new IllegalMoveException("not your turn")).hasMessage("not your turn");
    assertThat(new InvalidConfigException("players must be 2..4"))
        .hasMessage("players must be 2..4");
  }
}
