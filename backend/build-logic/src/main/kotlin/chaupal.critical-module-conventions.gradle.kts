// Modules whose bugs cost money or break the law: rules engines, economy, compliance.
// They need 90 % line/branch coverage and a PIT mutation score of at least 75 % (build prompt §9).
extra["coverageMinimum"] = 0.90

apply(plugin = "chaupal.module-conventions")
apply(plugin = "info.solidsoft.pitest")

val libs = the<VersionCatalogsExtension>().named("libs")

configure<info.solidsoft.gradle.pitest.PitestPluginExtension> {
  junit5PluginVersion = libs.findVersion("pitest-junit5").get().requiredVersion
  targetClasses = setOf("com.chaupal.*")
  excludedClasses = setOf("*Application", "*.package-info")
  mutationThreshold = 75
  coverageThreshold = 90
  threads = Runtime.getRuntime().availableProcessors().coerceAtMost(8)
  outputFormats = setOf("HTML", "XML")
  timestampedReports = false
}

tasks.named("check") { dependsOn("pitest") }
