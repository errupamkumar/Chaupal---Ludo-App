package com.chaupal.rules;

import static org.assertj.core.api.Assertions.assertThat;

import com.chaupal.rules.testing.RulesSpec;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.databind.JsonNode;

/** The Java RNG reproduces {@code rules-spec/rng/vectors.json} exactly (ADR-0007). */
@Tag("conformance")
@Tag("CR-8")
class RngConformanceTest {

  static Stream<JsonNode> vectors() {
    return RulesSpec.read("rng", "vectors.json").get("vectors").valueStream();
  }

  @ParameterizedTest(name = "seed {index}")
  @MethodSource("vectors")
  void reproducesReferenceWordsAndDice(JsonNode vector) {
    String seed = vector.get("seed").asString();

    Rng rng = Rng.of(seed);
    List<Long> words = new ArrayList<>();
    for (JsonNode ignored : vector.get("words")) {
      Rng.Draw draw = rng.nextWord();
      words.add(draw.value());
      rng = draw.next();
    }
    assertThat(words)
        .containsExactlyElementsOf(
            vector.get("words").valueStream().map(JsonNode::asLong).toList());

    Rng diceRng = Rng.of(seed);
    List<Long> dice = new ArrayList<>();
    for (JsonNode ignored : vector.get("dice")) {
      Rng.Draw draw = diceRng.rollDie();
      dice.add(draw.value());
      diceRng = draw.next();
    }
    assertThat(dice)
        .containsExactlyElementsOf(vector.get("dice").valueStream().map(JsonNode::asLong).toList());
    assertThat(diceRng.counter()).isEqualTo(vector.get("counterAfterDice").asLong());
  }
}
