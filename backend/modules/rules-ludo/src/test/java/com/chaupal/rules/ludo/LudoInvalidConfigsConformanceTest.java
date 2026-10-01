package com.chaupal.rules.ludo;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.rules.testing.RulesSpec;
import java.util.stream.Stream;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;

/** Every config in rules-spec/ludo/invalid-configs.json is rejected, as by the TS validator. */
@Tag("conformance")
@Tag("FR-03")
class LudoInvalidConfigsConformanceTest {

  static Stream<Object[]> cases() {
    return RulesSpec.read("ludo", "invalid-configs.json")
        .get("cases")
        .valueStream()
        .map(c -> new Object[] {c.get("name").asString(), c.get("config")});
  }

  @ParameterizedTest(name = "rejects {0}")
  @MethodSource("cases")
  void rejects(String name, JsonNode config) {
    assertThatThrownBy(
            () ->
                RulesSpec.JSON
                    .readerFor(LudoConfig.class)
                    .with(
                        DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES,
                        DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES,
                        DeserializationFeature.FAIL_ON_NULL_CREATOR_PROPERTIES)
                    .readValue(config))
        .as(name)
        .isNotNull();
  }
}
