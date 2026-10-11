plugins { id("chaupal.critical-module-conventions") }

description =
    "Economy (FR-10, CR-1..CR-5): append-only ledger, game-minted rewards, daily rewards, wallet."

dependencies {
  implementation(project(":platform"))
  implementation(project(":identity"))
  implementation(project(":match"))
  implementation(libs.spring.boot.starter.webmvc)
  implementation(libs.spring.boot.starter.actuator)
  implementation(libs.spring.boot.starter.jooq)
  implementation(libs.spring.boot.starter.flyway)
  implementation(libs.spring.modulith.starter.core)
  implementation(libs.spring.modulith.starter.jdbc)
  runtimeOnly(libs.postgresql)
  runtimeOnly(libs.flyway.postgresql)
  compileOnly(libs.jspecify)

  testImplementation(testFixtures(project(":platform")))
  testImplementation(libs.spring.boot.starter.webmvc.test)
  testImplementation(libs.spring.security.test)
  testImplementation(libs.archunit.junit5)
}
