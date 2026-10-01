plugins { id("chaupal.module-conventions") }

description = "Identity (FR-01): guest accounts, JWT access tokens, rotating refresh tokens."

dependencies {
  implementation(project(":platform"))
  api(libs.spring.boot.starter.oauth2.resource.server)
  implementation(libs.spring.boot.starter.security)
  implementation(libs.spring.boot.starter.webmvc)
  implementation(libs.spring.boot.starter.validation)
  implementation(libs.spring.boot.starter.jooq)
  implementation(libs.spring.boot.starter.flyway)
  runtimeOnly(libs.postgresql)
  runtimeOnly(libs.flyway.postgresql)
  compileOnly(libs.jspecify)

  testImplementation(testFixtures(project(":platform")))
  testImplementation(libs.spring.boot.starter.webmvc.test)
  testImplementation(libs.spring.security.test)
}
