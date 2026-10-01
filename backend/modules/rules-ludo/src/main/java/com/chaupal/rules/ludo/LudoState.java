package com.chaupal.rules.ludo;

import com.chaupal.rules.Rng;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Immutable Ludo state (§3).
 *
 * @param tokens {@code tokens[player][token]}: -1 yard, 0..50 main track, 51..55 home column, 56
 *     home
 */
public record LudoState(
    LudoConfig config,
    List<Integer> seats,
    List<List<Integer>> tokens,
    int current,
    Phase phase,
    @Nullable Integer dice,
    int sixesInRow,
    List<Integer> finished,
    Rng rng) {

  public static final int YARD = -1;
  public static final int LAST_TRACK_POSITION = 50;
  public static final int HOME = 56;

  /** What the current player must do next. */
  public enum Phase {
    @JsonProperty("roll")
    ROLL,
    @JsonProperty("move")
    MOVE,
    @JsonProperty("over")
    OVER
  }

  public LudoState {
    seats = List.copyOf(seats);
    tokens = tokens.stream().map(List::copyOf).toList();
    finished = List.copyOf(finished);
  }

  public int position(int player, int token) {
    return tokens.get(player).get(token);
  }
}
