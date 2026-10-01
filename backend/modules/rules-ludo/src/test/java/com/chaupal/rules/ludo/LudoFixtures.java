package com.chaupal.rules.ludo;

import com.chaupal.rules.testing.RulesSpec;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Builds Ludo configs and states from rules-spec JSON for the conformance tests. */
final class LudoFixtures {

  static final LudoRules RULES = new LudoRules();

  private LudoFixtures() {}

  static LudoConfig preset(String name) {
    return RulesSpec.JSON.treeToValue(
        RulesSpec.read("ludo", "presets.json").get(name), LudoConfig.class);
  }

  /** The fixture's preset with its overrides applied. */
  static LudoConfig config(JsonNode fixture) {
    ObjectNode merged =
        (ObjectNode)
            RulesSpec.read("ludo", "presets.json").get(fixture.get("preset").asString()).deepCopy();
    JsonNode overrides = fixture.get("overrides");
    if (overrides != null) {
      for (Map.Entry<String, JsonNode> entry : overrides.properties()) {
        merged.set(entry.getKey(), entry.getValue());
      }
    }
    return RulesSpec.JSON.treeToValue(merged, LudoConfig.class);
  }

  /** initialState(config, seed) with the fixture's "setup" fields laid over it. */
  static LudoState startState(JsonNode fixture) {
    LudoState initial = RULES.initialState(config(fixture), fixture.get("seed").asString());
    JsonNode setup = fixture.get("setup");
    if (setup == null) {
      return initial;
    }
    ObjectNode state = RulesSpec.JSON.valueToTree(initial);
    for (Iterator<Map.Entry<String, JsonNode>> it = setup.properties().iterator(); it.hasNext(); ) {
      Map.Entry<String, JsonNode> entry = it.next();
      state.set(entry.getKey(), entry.getValue());
    }
    return RulesSpec.JSON.treeToValue(state, LudoState.class);
  }

  static JsonNode toJson(Object value) {
    return RulesSpec.JSON.valueToTree(value);
  }

  /** Lists are written with their element type, so polymorphic "type" ids are not erased. */
  static JsonNode eventsJson(List<LudoEvent> events) {
    return RulesSpec.JSON.readTree(
        RulesSpec.JSON
            .writerFor(new TypeReference<List<LudoEvent>>() {})
            .writeValueAsString(events));
  }

  static JsonNode movesJson(List<LudoMove> moves) {
    return RulesSpec.JSON.readTree(
        RulesSpec.JSON.writerFor(new TypeReference<List<LudoMove>>() {}).writeValueAsString(moves));
  }
}
