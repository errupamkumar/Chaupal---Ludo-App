plugins { id("chaupal.app-conventions") }

description = "WebSocket match server: matchmaking, rooms, turn engine, presence."

dependencies {
  implementation(project(":platform"))
  implementation(project(":identity"))
  implementation(project(":economy"))
  implementation(project(":leaderboard"))
  implementation(project(":match"))
  runtimeOnly(project(":rules-ludo"))
  runtimeOnly(project(":rules-snakes"))
  implementation(libs.spring.boot.starter.webmvc)
  implementation(libs.spring.boot.starter.websocket)
  implementation(libs.bundles.runtime.common)
  runtimeOnly(libs.postgresql)
  runtimeOnly(libs.flyway.postgresql)

  testImplementation(testFixtures(project(":platform")))
}
