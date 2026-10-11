package com.chaupal.rules.ludo;

import com.chaupal.rules.InvalidConfigException;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.HashSet;
import java.util.List;

/**
 * Ludo house rules (§2), validated on construction against the constraints of {@code
 * rules-spec/ludo/house-rules.schema.json}.
 */
public record LudoConfig(
    int players,
    int tokensPerPlayer,
    List<Integer> entryRolls,
    boolean extraTurnOnSix,
    int forfeitAfterConsecutiveSixes,
    boolean extraTurnOnCapture,
    boolean extraTurnOnHome,
    List<Integer> safeSquares,
    EndCondition endCondition,
    boolean teams) {

  /** When the game ends (§2, §6.5). */
  public enum EndCondition {
    @JsonProperty("firstFinisher")
    FIRST_FINISHER,
    @JsonProperty("allButOne")
    ALL_BUT_ONE
  }

  public LudoConfig {
    if (entryRolls == null || safeSquares == null || endCondition == null) {
      throw new InvalidConfigException("entryRolls, safeSquares and endCondition are required");
    }
    requireRange("players", players, 2, 4);
    requireRange("tokensPerPlayer", tokensPerPlayer, 1, 4);
    requireRange("forfeitAfterConsecutiveSixes", forfeitAfterConsecutiveSixes, 0, 6);
    entryRolls = uniqueInRange("entryRolls", entryRolls, 1, 6);
    if (entryRolls.isEmpty()) {
      throw new InvalidConfigException("entryRolls must not be empty");
    }
    safeSquares = uniqueInRange("safeSquares", safeSquares, 0, 51);
    if (forfeitAfterConsecutiveSixes == 1 && entryRolls.stream().allMatch(roll -> roll == 6)) {
      throw new InvalidConfigException(
          "when every six forfeits the turn, entryRolls needs a value other than 6");
    }
    if (teams && players != 4) {
      throw new InvalidConfigException("team play needs 4 players");
    }
  }

  /** §2 Teams: the partner of a player in team play, or -1 without teams. */
  public int partnerOf(int player) {
    return teams ? (player + 2) % 4 : -1;
  }

  private static void requireRange(String name, int value, int min, int max) {
    if (value < min || value > max) {
      throw new InvalidConfigException(name + " must be in " + min + ".." + max + ": " + value);
    }
  }

  private static List<Integer> uniqueInRange(String name, List<Integer> values, int min, int max) {
    List<Integer> copy = List.copyOf(values);
    if (new HashSet<>(copy).size() != copy.size()) {
      throw new InvalidConfigException(name + " must not contain duplicates: " + copy);
    }
    copy.forEach(value -> requireRange(name, value, min, max));
    return copy;
  }
}
