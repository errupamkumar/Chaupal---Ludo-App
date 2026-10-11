package com.chaupal.rules.snakes;

import static com.chaupal.rules.snakes.SnakesFixtures.RULES;
import static com.chaupal.rules.snakes.SnakesFixtures.eventsJson;
import static com.chaupal.rules.snakes.SnakesFixtures.movesJson;
import static com.chaupal.rules.snakes.SnakesFixtures.toJson;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.rules.GameRegistry;
import com.chaupal.rules.IllegalMoveException;
import com.chaupal.rules.testing.RulesSpec;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;

/** Runs every fixture in rules-spec/snakes/fixtures against the Java engine (ADR-0007). */
@Tag("conformance")
@Tag("FR-05")
class SnakesConformanceTest {

  static List<Path> fixtures() {
    return RulesSpec.jsonFiles("snakes", "fixtures");
  }

  @Test
  void hasFixturesToRun() {
    assertThat(fixtures()).hasSizeGreaterThanOrEqualTo(18);
  }

  @Test
  void isDiscoveredAsAPlugin() {
    assertThat(GameRegistry.discover(getClass().getClassLoader()).find(SnakesRules.ID)).isPresent();
  }

  @Test
  void acceptsEveryBoardPreset() {
    RulesSpec.read("snakes", "presets.json")
        .propertyNames()
        .forEach(name -> assertThat(SnakesFixtures.preset(name).players()).isEqualTo(4));
  }

  @ParameterizedTest(name = "{0}")
  @MethodSource("fixtureNames")
  void fixture(String id, Path file) {
    JsonNode fixture = RulesSpec.read(file);
    SnakesState state = SnakesFixtures.startState(fixture);
    int index = 0;
    for (JsonNode step : fixture.get("steps")) {
      String where = id + " step " + index++;
      if (step.has("legal")) {
        int player = step.get("legal").get("player").asInt();
        assertThat(movesJson(RULES.legalMoves(state, player)))
            .as(where)
            .isEqualTo(step.get("legal").get("moves"));
      } else if (step.has("illegal")) {
        assertRejected(state, step.get("move"), where);
      } else {
        SnakesMove move = RulesSpec.JSON.treeToValue(step.get("move"), SnakesMove.class);
        var applied = RULES.apply(state, move);
        assertThat(eventsJson(applied.events())).as(where).isEqualTo(step.get("events"));
        state = applied.state();
      }
    }
    JsonNode actual = toJson(state);
    for (Map.Entry<String, JsonNode> expected : fixture.get("expect").properties()) {
      assertThat(actual.get(expected.getKey()))
          .as(id + " final " + expected.getKey())
          .isEqualTo(expected.getValue());
    }
  }

  static Stream<Object[]> fixtureNames() {
    return fixtures().stream()
        .map(file -> new Object[] {file.getFileName().toString().replace(".json", ""), file});
  }

  /** A move that does not parse (unknown type) counts as rejected, like an illegal one. */
  private static void assertRejected(SnakesState state, JsonNode moveJson, String where) {
    SnakesMove move;
    try {
      move = RulesSpec.JSON.treeToValue(moveJson, SnakesMove.class);
    } catch (JacksonException unparseable) {
      return;
    }
    assertThatThrownBy(() -> RULES.apply(state, move))
        .as(where)
        .isInstanceOf(IllegalMoveException.class);
  }
}
