plugins { `kotlin-dsl` }

// IDEs (e.g. VS Code's Gradle Build Server) may import build-logic as a standalone build with a
// different Gradle version. Give that standalone build its own output directory so it can never
// delete the generated accessors that the real backend build (where build-logic is included) uses.
if (gradle.parent == null) {
  layout.buildDirectory = layout.projectDirectory.dir("build-ide")
}

dependencies {
  implementation(libs.gradle.spring.boot)
  implementation(libs.gradle.spotless)
  implementation(libs.gradle.spotbugs)
  implementation(libs.gradle.errorprone)
  implementation(libs.gradle.pitest)
}
