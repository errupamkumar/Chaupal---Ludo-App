plugins { id("chaupal.java-conventions") }

description = "Architecture rules over all bounded-context modules. Test-only project."

dependencies {
  // Every module is verified automatically; adding a context needs no edit here.
  rootDir.resolve("modules")
    .listFiles { dir -> dir.isDirectory && dir.resolve("build.gradle.kts").exists() }
    ?.forEach { testImplementation(project(":${it.name}")) }

  testImplementation(libs.spring.modulith.starter.test)
  testImplementation(libs.archunit.junit5)
}
