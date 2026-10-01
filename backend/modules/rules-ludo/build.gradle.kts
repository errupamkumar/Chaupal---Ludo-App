plugins { id("chaupal.critical-module-conventions") }

description = "Ludo engine (FR-03): implements rules-spec/ludo/RULES.md; registered via ServiceLoader."

dependencies {
  api(project(":rules"))
  // Annotations only, so events and moves serialise with the names defined in RULES.md.
  api("com.fasterxml.jackson.core:jackson-annotations")
  compileOnly(libs.jspecify)

  testImplementation(testFixtures(project(":rules")))
  testImplementation(libs.jqwik)
}
