package com.chaupal.rules.snakes;

import com.chaupal.rules.testing.RulesSpec;
import java.util.List;
import java.util.Map;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Builds Snakes & Ladders configs and states from rules-spec JSON for the conformance tests. */
final class SnakesFixtures {

  static final SnakesRules RULES = new SnakesRules();

  private SnakesFixtures() {}

  static SnakesConfig preset(String name) {
    return RulesSpec.JSON.treeToValue(
        RulesSpec.read("snakes", "presets.json").get(name), SnakesConfig.class);
  }

  /** The fixture's preset with its overrides applied. */
  static SnakesConfig config(JsonNode fixture) {
    ObjectNode merged =
        (ObjectNode)
            RulesSpec.read("snakes", "presets.json")
                .get(fixture.get("preset").asString())
                .deepCopy();
    JsonNode overrides = fixture.get("overrides");
    if (overrides != null) {
      for (Map.Entry<String, JsonNode> entry : overrides.properties()) {
        merged.set(entry.getKey(), entry.getValue());
      }
    }
    return RulesSpec.JSON.treeToValue(merged, SnakesConfig.class);
  }

  /** initialState(config, seed) with the fixture's "setup" fields laid over it. */
  static SnakesState startState(JsonNode fixture) {
    SnakesState initial = RULES.initialState(config(fixture), fixture.get("seed").asString());
    JsonNode setup = fixture.get("setup");
    if (setup == null) {
      return initial;
    }
    ObjectNode state = RulesSpec.JSON.valueToTree(initial);
    for (Map.Entry<String, JsonNode> entry : setup.properties()) {
      state.set(entry.getKey(), entry.getValue());
    }
    return RulesSpec.JSON.treeToValue(state, SnakesState.class);
  }

  static JsonNode toJson(Object value) {
    return RulesSpec.JSON.valueToTree(value);
  }

  /** Lists are written with their element type, so polymorphic "type" ids are not erased. */
  static JsonNode eventsJson(List<SnakesEvent> events) {
    return RulesSpec.JSON.readTree(
        RulesSpec.JSON
            .writerFor(new TypeReference<List<SnakesEvent>>() {})
            .writeValueAsString(events));
  }

  static JsonNode movesJson(List<SnakesMove> moves) {
    return RulesSpec.JSON.readTree(
        RulesSpec.JSON
            .writerFor(new TypeReference<List<SnakesMove>>() {})
            .writeValueAsString(moves));
  }
}
