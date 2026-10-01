plugins { id("chaupal.app-conventions") }

description = "REST APIs: auth, profile, social, shop, village, config, admin."

dependencies {
  implementation(project(":platform"))
  implementation(project(":identity"))
  implementation(libs.spring.boot.starter.webmvc)
  implementation(libs.spring.boot.starter.validation)
  implementation(libs.springdoc.webmvc.ui)
  implementation(libs.bundles.runtime.common)
  runtimeOnly(libs.postgresql)
  runtimeOnly(libs.flyway.postgresql)

  testImplementation(testFixtures(project(":platform")))
}
