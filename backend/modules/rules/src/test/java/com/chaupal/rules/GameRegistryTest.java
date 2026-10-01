package com.chaupal.rules;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;

import java.util.List;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("FR-21")
class GameRegistryTest {

  @Test
  void findsEnginesById() {
    GameRegistry registry = new GameRegistry(List.of(new FakeGame("ludo"), new FakeGame("bagh")));

    assertThat(registry.ids()).containsExactly("bagh", "ludo");
    assertThat(registry.find("ludo")).get().extracting(GameRules::id).isEqualTo("ludo");
    assertThat(registry.find("carrom")).isEmpty();
  }

  @Test
  void rejectsTwoEnginesWithTheSameId() {
    assertThatIllegalStateException()
        .isThrownBy(() -> new GameRegistry(List.of(new FakeGame("ludo"), new FakeGame("ludo"))));
  }

  @Test
  void discoversNothingWhenNoEngineIsRegistered() {
    assertThat(GameRegistry.discover(getClass().getClassLoader()).ids()).isEmpty();
  }

  private record FakeGame(String id) implements GameRules<String, String, String, String, String> {

    @Override
    public int playerCount(String config) {
      return 2;
    }

    @Override
    public String initialState(String config, String seed) {
      return config;
    }

    @Override
    public List<String> legalMoves(String state, int player) {
      return List.of();
    }

    @Override
    public Applied<String, String> apply(String state, String move) {
      throw new IllegalMoveException(move);
    }

    @Override
    public boolean isTerminal(String state) {
      return true;
    }

    @Override
    public String result(String state) {
      return state;
    }

    @Override
    public GameTypes<String, String, String, String, String> types() {
      return new GameTypes<>(String.class, String.class, String.class, String.class, String.class);
    }
  }
}
