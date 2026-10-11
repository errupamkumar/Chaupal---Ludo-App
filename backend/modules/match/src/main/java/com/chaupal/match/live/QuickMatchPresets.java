package com.chaupal.match.live;

import com.chaupal.match.live.ProtocolException.Code;
import java.util.Map;
import java.util.Optional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The house rules of public quick matches (FR-07 matchmaking). Strangers are only matched on rules
 * the server defines, never on rules a client sends. They mirror rules-spec/{ludo,snakes}/presets
 * and move to remote config with live-ops (FR-23).
 */
public final class QuickMatchPresets {

  /** A quick-match table: which game and which house rules. */
  public record Preset(String id, String game, JsonNode config) {}

  private static final String LUDO_RULES =
      "\"entryRolls\":[6],\"extraTurnOnSix\":true,\"forfeitAfterConsecutiveSixes\":3,"
          + "\"extraTurnOnCapture\":true,\"extraTurnOnHome\":true,"
          + "\"safeSquares\":[0,8,13,21,26,34,39,47]";

  private static final String SNAKES_CLASSIC =
      "\"ladders\":[{\"from\":1,\"to\":38},{\"from\":4,\"to\":14},{\"from\":9,\"to\":31},"
          + "{\"from\":21,\"to\":42},{\"from\":28,\"to\":84},{\"from\":36,\"to\":44},"
          + "{\"from\":51,\"to\":67},{\"from\":71,\"to\":91},{\"from\":80,\"to\":100}],"
          + "\"snakes\":[{\"from\":16,\"to\":6},{\"from\":47,\"to\":26},{\"from\":49,\"to\":11},"
          + "{\"from\":56,\"to\":53},{\"from\":62,\"to\":19},{\"from\":64,\"to\":60},"
          + "{\"from\":87,\"to\":24},{\"from\":93,\"to\":73},{\"from\":95,\"to\":75},"
          + "{\"from\":98,\"to\":78}],\"exactFinish\":true,\"extraTurnOnSix\":true,"
          + "\"endCondition\":\"firstFinisher\"";

  private final Map<String, Preset> presets;

  public QuickMatchPresets(JsonMapper json) {
    this.presets =
        Map.of(
            "ludo-classic-2",
            ludo(json, "ludo-classic-2", 2, 4, "allButOne", false),
            "ludo-classic-4",
            ludo(json, "ludo-classic-4", 4, 4, "allButOne", false),
            "ludo-quick-2",
            ludo(json, "ludo-quick-2", 2, 2, "firstFinisher", false),
            "ludo-quick-4",
            ludo(json, "ludo-quick-4", 4, 2, "firstFinisher", false),
            "ludo-team",
            ludo(json, "ludo-team", 4, 4, "firstFinisher", true),
            "snakes-2",
            snakes(json, "snakes-2", 2),
            "snakes-4",
            snakes(json, "snakes-4", 4));
  }

  public Optional<Preset> find(String id) {
    return Optional.ofNullable(presets.get(id));
  }

  public Preset require(String id) {
    return find(id)
        .orElseThrow(() -> new ProtocolException(Code.UNKNOWN_GAME, "unknown quick match " + id));
  }

  private static Preset ludo(
      JsonMapper json, String id, int players, int tokens, String end, boolean teams) {
    String config =
        "{\"players\":%d,\"tokensPerPlayer\":%d,%s,\"endCondition\":\"%s\",\"teams\":%s}"
            .formatted(players, tokens, LUDO_RULES, end, teams);
    return new Preset(id, "ludo", json.readTree(config));
  }

  private static Preset snakes(JsonMapper json, String id, int players) {
    String config = "{\"players\":%d,%s}".formatted(players, SNAKES_CLASSIC);
    return new Preset(id, "snakes", json.readTree(config));
  }
}
