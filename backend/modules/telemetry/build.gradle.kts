plugins { id("chaupal.module-conventions") }

description = "Telemetry (NFR-Reliability): client crash reports and the public ping."

dependencies {
  implementation(project(":platform"))
  implementation(libs.spring.boot.starter.webmvc)
  implementation(libs.spring.boot.starter.validation)
  implementation(libs.spring.boot.starter.actuator)
  implementation(libs.spring.boot.starter.jooq)
  implementation(libs.spring.boot.starter.flyway)
  runtimeOnly(libs.postgresql)
  runtimeOnly(libs.flyway.postgresql)
  compileOnly(libs.jspecify)

  testImplementation(project(":identity"))
  testImplementation(testFixtures(project(":platform")))
  testImplementation(libs.spring.boot.starter.webmvc.test)
}
