plugins { id("chaupal.module-conventions") }

description = "Leaderboard (FR-14): weekly wins in Redis and the names players choose to show."

dependencies {
  implementation(project(":platform"))
  implementation(project(":identity"))
  implementation(project(":match"))
  implementation(libs.spring.boot.starter.webmvc)
  implementation(libs.spring.boot.starter.validation)
  implementation(libs.spring.boot.starter.data.redis)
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
}
