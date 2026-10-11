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

  /** A game whose only state is the list of legal moves of the current player. */
  private static final class ListGame
      implements GameRules<String, List<String>, String, String, String> {
    @Override
    public String id() {
      return "list";
    }

    @Override
    public int playerCount(String config) {
      return 2;
    }

    @Override
    public List<String> initialState(String config, String seed) {
      return List.of();
    }

    @Override
    public List<String> legalMoves(List<String> state, int player) {
      return player == 0 ? state : List.of();
    }

    @Override
    public Applied<List<String>, String> apply(List<String> state, String move) {
      return new Applied<>(state, List.of());
    }

    @Override
    public boolean isTerminal(List<String> state) {
      return state.isEmpty();
    }

    @Override
    public String result(List<String> state) {
      return "done";
    }

    @Override
    public GameTypes<String, List<String>, String, String, String> types() {
      throw new UnsupportedOperationException();
    }
  }

  @Test
  void theDefaultBotPlaysTheFirstLegalMove() {
    ListGame game = new ListGame();
    assertThat(game.botMove(List.of("b", "a"), 0)).isEqualTo("b");
    assertThatThrownBy(() -> game.botMove(List.of("b"), 1))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("no legal move");
  }
}
