plugins { id("chaupal.module-conventions") }

description = "Match (FR-07, CR-8): private rooms, server-authoritative turns, WebSocket protocol."

dependencies {
  implementation(project(":platform"))
  implementation(project(":identity"))
  implementation(project(":rules"))
  runtimeOnly(project(":rules-ludo"))
  runtimeOnly(project(":rules-snakes"))
  implementation(libs.spring.boot.starter.websocket)
  implementation(libs.spring.boot.starter.actuator)
  implementation(libs.spring.boot.starter.data.redis)
  implementation(libs.spring.boot.starter.jooq)
  implementation(libs.spring.boot.starter.flyway)
  implementation(libs.spring.modulith.starter.core)
  implementation(libs.spring.modulith.starter.jdbc)
  runtimeOnly(libs.postgresql)
  runtimeOnly(libs.flyway.postgresql)
  compileOnly(libs.jspecify)

  testImplementation(testFixtures(project(":platform")))
  testImplementation(project(":rules-ludo"))
  testImplementation(project(":rules-snakes"))
}
