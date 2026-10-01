// Shared conventions for every backend Java project: toolchain, formatting, static analysis,
// tests and coverage. Module- and app-specific conventions build on top of this one.
import net.ltgt.gradle.errorprone.CheckSeverity
import net.ltgt.gradle.errorprone.errorprone

plugins {
  java
  jacoco
  checkstyle
  id("com.diffplug.spotless")
  id("com.github.spotbugs")
  id("net.ltgt.errorprone")
}

val libs = the<VersionCatalogsExtension>().named("libs")

fun lib(alias: String) = libs.findLibrary(alias).get()

fun version(alias: String) = libs.findVersion(alias).get().requiredVersion

group = "com.chaupal"

java { toolchain { languageVersion = JavaLanguageVersion.of(version("java")) } }

/**
 * Minimum line and branch coverage enforced by `check`. Critical modules set the extra property
 * `coverageMinimum` before applying these conventions.
 */
val coverageMinimum = (findProperty("coverageMinimum") as? Double) ?: 0.80

// Every source set (main, test, testFixtures, …) resolves versions from the same BOMs.
sourceSets.configureEach {
  dependencies {
    add(implementationConfigurationName, platform(lib("spring-boot-bom")))
    add(implementationConfigurationName, platform(lib("spring-modulith-bom")))
    add(annotationProcessorConfigurationName, platform(lib("spring-boot-bom")))
  }
}

dependencies {
  "compileOnly"(lib("jspecify"))
  "testCompileOnly"(lib("jspecify"))
  "errorprone"(lib("errorprone-core"))
  "errorprone"(lib("nullaway"))

  "testImplementation"(lib("spring-boot-starter-test"))
  "testRuntimeOnly"("org.junit.platform:junit-platform-launcher")
}

tasks.withType<JavaCompile>().configureEach {
  options.encoding = "UTF-8"
  options.release = version("java").toInt()
  options.compilerArgs.addAll(listOf("-parameters", "-Xlint:all,-processing,-serial", "-Werror"))
  options.errorprone {
    disableWarningsInGeneratedCode = true
    // Packages opt in to null checking with @NullMarked (package-info.java).
    check("NullAway", CheckSeverity.ERROR)
    option("NullAway:OnlyNullMarked", "true")
    // Tests use mocks and AssertJ heavily; NullAway adds noise there without catching real bugs.
    if (name.contains("Test")) disable("NullAway")
  }
}

spotless {
  java {
    googleJavaFormat(version("google-java-format"))
    removeUnusedImports()
    trimTrailingWhitespace()
    endWithNewline()
    targetExclude("build/**")
  }
}

checkstyle {
  toolVersion = version("checkstyle")
  configFile = rootProject.file("config/checkstyle/checkstyle.xml")
  maxWarnings = 0
}

spotbugs {
  excludeFilter = rootProject.file("config/spotbugs/exclude.xml")
}

tasks.named("spotbugsTest") { enabled = false }

tasks.withType<com.github.spotbugs.snom.SpotBugsTask>().configureEach {
  reports.create("html") { required = true }
}

tasks.withType<Test>().configureEach {
  useJUnitPlatform {
    // Run a requirement's tests only: ./gradlew test -PincludeTags=FR-07
    providers.gradleProperty("includeTags").orNull?.let { includeTags(*it.split(",").toTypedArray()) }
  }
  jvmArgs("-XX:+EnableDynamicAgentLoading")
  testLogging {
    events("failed", "skipped")
    exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
  }
  finalizedBy(tasks.named("jacocoTestReport"))
}

tasks.named<JacocoReport>("jacocoTestReport") {
  reports {
    xml.required = true
    html.required = true
  }
}

val coverageExclusions = listOf("**/*Application.class", "**/package-info.class")

tasks.withType<JacocoReport>().configureEach {
  classDirectories.setFrom(classDirectories.files.map { fileTree(it) { exclude(coverageExclusions) } })
}

tasks.named<JacocoCoverageVerification>("jacocoTestCoverageVerification") {
  classDirectories.setFrom(
    sourceSets["main"].output.classesDirs.files.map { fileTree(it) { exclude(coverageExclusions) } }
  )
  violationRules {
    rule {
      limit {
        counter = "LINE"
        minimum = coverageMinimum.toBigDecimal()
      }
      limit {
        counter = "BRANCH"
        minimum = coverageMinimum.toBigDecimal()
      }
    }
  }
}

tasks.named("check") { dependsOn("jacocoTestCoverageVerification") }
