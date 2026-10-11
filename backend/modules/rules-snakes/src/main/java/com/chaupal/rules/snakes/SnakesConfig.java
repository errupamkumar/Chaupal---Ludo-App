package com.chaupal.rules.snakes;

import com.chaupal.rules.InvalidConfigException;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Snakes & Ladders house rules (§2), validated on construction against {@code
 * rules-spec/snakes/house-rules.schema.json} and the cross-field rules of RULES.md §2.
 */
public record SnakesConfig(
    int players,
    List<Jump> ladders,
    List<Jump> snakes,
    boolean exactFinish,
    boolean extraTurnOnSix,
    EndCondition endCondition) {

  /** At most this many snakes and ladders together (§2). */
  public static final int MAX_JUMPS = 30;

  /** A ladder (to above from) or a snake (to below from). */
  public record Jump(int from, int to) {}

  /** When the game ends (§2, §5.6). */
  public enum EndCondition {
    @JsonProperty("firstFinisher")
    FIRST_FINISHER,
    @JsonProperty("allButOne")
    ALL_BUT_ONE
  }

  public SnakesConfig {
    if (ladders == null || snakes == null || endCondition == null) {
      throw new InvalidConfigException("ladders, snakes and endCondition are required");
    }
    if (players < 2 || players > 4) {
      throw new InvalidConfigException("players must be in 2..4: " + players);
    }
    ladders = List.copyOf(ladders);
    snakes = List.copyOf(snakes);
    ladders.forEach(SnakesConfig::requireLadder);
    snakes.forEach(SnakesConfig::requireSnake);
    requireNoSharedStartsOrChains(Stream.concat(ladders.stream(), snakes.stream()).toList());
  }

  private static void requireLadder(Jump ladder) {
    if (ladder.from() < 1
        || ladder.from() > 99
        || ladder.to() <= ladder.from()
        || ladder.to() > 100) {
      throw new InvalidConfigException("a ladder must go up within 1..100: " + ladder);
    }
  }

  private static void requireSnake(Jump snake) {
    if (snake.from() < 2 || snake.from() > 99 || snake.to() >= snake.from() || snake.to() < 1) {
      throw new InvalidConfigException("a snake must go down within 1..99: " + snake);
    }
  }

  private static void requireNoSharedStartsOrChains(List<Jump> all) {
    if (all.size() > MAX_JUMPS) {
      throw new InvalidConfigException("at most " + MAX_JUMPS + " snakes and ladders");
    }
    Set<Integer> starts = new HashSet<>();
    for (Jump jump : all) {
      if (!starts.add(jump.from())) {
        throw new InvalidConfigException("two snakes or ladders start on square " + jump.from());
      }
    }
    for (Jump jump : all) {
      if (starts.contains(jump.to())) {
        throw new InvalidConfigException("a snake or ladder ends on a start: " + jump);
      }
    }
  }
}
