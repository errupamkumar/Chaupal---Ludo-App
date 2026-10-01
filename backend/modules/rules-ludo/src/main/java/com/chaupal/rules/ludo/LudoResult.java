package com.chaupal.rules.ludo;

import java.util.List;

/** Final ranking (§8): finishers in order, then the rest by progress, then player index. */
public record LudoResult(List<Integer> ranking) {
  public LudoResult {
    ranking = List.copyOf(ranking);
  }
}
