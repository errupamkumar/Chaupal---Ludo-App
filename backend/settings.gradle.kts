rootProject.name = "chaupal-backend"

pluginManagement {
  includeBuild("build-logic")
  repositories {
    gradlePluginPortal()
    mavenCentral()
  }
}

dependencyResolutionManagement {
  repositoriesMode = RepositoriesMode.FAIL_ON_PROJECT_REPOS
  repositories { mavenCentral() }
}

// Every directory under modules/ and apps/ that has a build file is a subproject,
// so adding a bounded context or a game never requires editing this file.
listOf("modules", "apps").forEach { group ->
  file(group)
    .listFiles { dir -> dir.isDirectory && File(dir, "build.gradle.kts").exists() }
    ?.sortedBy { it.name }
    ?.forEach { dir ->
      include(":${dir.name}")
      project(":${dir.name}").projectDir = dir
    }
}

// Cross-module verification: Spring Modulith boundaries and ArchUnit rules over every module.
include(":architecture-tests")
project(":architecture-tests").projectDir = file("verification/architecture-tests")
