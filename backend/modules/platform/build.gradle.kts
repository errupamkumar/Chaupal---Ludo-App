plugins {
  id("chaupal.module-conventions")
  `java-test-fixtures`
}

description = "Shared kernel: deployment roles, time, cross-cutting defaults. Depends on no other module."

dependencies {
  api("org.springframework.boot:spring-boot-autoconfigure")
  api("org.springframework.modulith:spring-modulith-api")
  compileOnly(libs.jspecify)

  testFixturesApi(libs.spring.boot.testcontainers)
  testFixturesApi(libs.testcontainers.postgresql)
  testFixturesApi(libs.testcontainers.junit)
  testFixturesApi(libs.testcontainers.redis)
  testFixturesApi(libs.spring.boot.starter.test)
  testFixturesImplementation("org.springframework:spring-web")
  testFixturesCompileOnly(libs.jspecify)
}
