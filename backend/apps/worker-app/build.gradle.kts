plugins { id("chaupal.app-conventions") }

description = "Async jobs: outbox relay, leaderboard rollups, purchase verification, deletion."

dependencies {
  implementation(project(":platform"))
  implementation(project(":telemetry"))
  // Web server only for actuator probes and metrics on the management port.
  implementation(libs.spring.boot.starter.webmvc)
  implementation(libs.bundles.runtime.common)
  runtimeOnly(libs.postgresql)
  runtimeOnly(libs.flyway.postgresql)

  testImplementation(testFixtures(project(":platform")))
}
