package com.chaupal.rules.snakes;

import static com.chaupal.rules.snakes.SnakesFixtures.RULES;
import static com.chaupal.rules.snakes.SnakesFixtures.eventsJson;
import static org.assertj.core.api.Assertions.assertThat;

import com.chaupal.rules.testing.RulesSpec;
import java.nio.file.Path;
import java.util.stream.Stream;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.databind.JsonNode;

/**
 * Differential test: full games recorded by the TypeScript engine in rules-spec/snakes/traces must
 * produce identical events, move by move, on the Java engine (ADR-0007).
 */
@Tag("conformance")
@Tag("FR-05")
class SnakesTracesConformanceTest {

  @Test
  void hasTracesToReplay() {
    assertThat(RulesSpec.jsonFiles("snakes", "traces")).hasSizeGreaterThanOrEqualTo(12);
  }

  @ParameterizedTest(name = "{0}")
  @MethodSource("traces")
  void replaysIdentically(String id, Path file) {
    JsonNode trace = RulesSpec.read(file);
    SnakesConfig config = RulesSpec.JSON.treeToValue(trace.get("config"), SnakesConfig.class);
    SnakesState state = RULES.initialState(config, trace.get("seed").asString());
    JsonNode moves = trace.get("moves");
    JsonNode events = trace.get("events");
    for (int i = 0; i < moves.size(); i++) {
      var applied = RULES.apply(state, RulesSpec.JSON.treeToValue(moves.get(i), SnakesMove.class));
      assertThat(eventsJson(applied.events())).as(id + " move " + i).isEqualTo(events.get(i));
      state = applied.state();
    }
    assertThat(RULES.isTerminal(state)).as(id + " ends").isTrue();
  }

  static Stream<Object[]> traces() {
    return RulesSpec.jsonFiles("snakes", "traces").stream()
        .map(file -> new Object[] {file.getFileName().toString().replace(".json", ""), file});
  }
}
