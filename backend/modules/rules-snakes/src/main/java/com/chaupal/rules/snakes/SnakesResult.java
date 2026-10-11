package com.chaupal.rules.snakes;

import java.util.List;

/** Final ranking (§7): finishers in order, then the rest by position, then player index. */
public record SnakesResult(List<Integer> ranking) {
  public SnakesResult {
    ranking = List.copyOf(ranking);
  }
}
