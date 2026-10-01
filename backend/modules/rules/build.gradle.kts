plugins {
  id("chaupal.critical-module-conventions")
  `java-test-fixtures`
}

description = "Game rules API: engine contract, seeded HMAC RNG, plugin registry (ADR-0007)."

dependencies {
  api("org.springframework.modulith:spring-modulith-api")
  compileOnly(libs.jspecify)

  testFixturesApi("tools.jackson.core:jackson-databind")
  testFixturesCompileOnly(libs.jspecify)
  testImplementation(libs.jqwik)
}
