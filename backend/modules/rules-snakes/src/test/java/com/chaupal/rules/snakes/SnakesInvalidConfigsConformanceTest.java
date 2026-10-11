package com.chaupal.rules.snakes;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chaupal.rules.testing.RulesSpec;
import java.util.stream.Stream;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.MapperFeature;
import tools.jackson.databind.json.JsonMapper;

/** Every config in rules-spec/snakes/invalid-configs.json is rejected, as by the TS validator. */
@Tag("conformance")
@Tag("FR-05")
class SnakesInvalidConfigsConformanceTest {

  /** Same settings as the server's protocol boundary (LiveMatch.STRICT_CONFIG). */
  static final JsonMapper STRICT =
      JsonMapper.builder()
          .enable(
              DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES,
              DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES,
              DeserializationFeature.FAIL_ON_NULL_CREATOR_PROPERTIES,
              DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
          .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
          .disable(MapperFeature.ALLOW_COERCION_OF_SCALARS)
          .build();

  static Stream<Object[]> cases() {
    return RulesSpec.read("snakes", "invalid-configs.json")
        .get("cases")
        .valueStream()
        .map(c -> new Object[] {c.get("name").asString(), c.get("config")});
  }

  @ParameterizedTest(name = "rejects {0}")
  @MethodSource("cases")
  void rejects(String name, JsonNode config) {
    assertThatThrownBy(() -> STRICT.readerFor(SnakesConfig.class).readValue(config))
        .as(name)
        .isNotNull();
  }
}
