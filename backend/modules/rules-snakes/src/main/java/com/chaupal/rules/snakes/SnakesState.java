package com.chaupal.rules.snakes;

import com.chaupal.rules.Rng;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

/**
 * Immutable Snakes & Ladders state (§3).
 *
 * @param positions {@code positions[player]}: 0 before the board, 1..100 on it, 100 finished
 */
public record SnakesState(
    SnakesConfig config,
    List<Integer> positions,
    int current,
    Phase phase,
    List<Integer> finished,
    Rng rng) {

  public static final int START = 0;
  public static final int FINISH = 100;

  /** What the current player must do next. */
  public enum Phase {
    @JsonProperty("roll")
    ROLL,
    @JsonProperty("over")
    OVER
  }

  public SnakesState {
    positions = List.copyOf(positions);
    finished = List.copyOf(finished);
  }
}
