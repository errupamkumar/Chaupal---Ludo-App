// A runnable Spring Boot deployable (apps/<name>). Apps only assemble modules and configuration.
plugins {
  id("chaupal.java-conventions")
  id("org.springframework.boot")
}

springBoot { buildInfo() }

tasks.named<org.springframework.boot.gradle.tasks.bundling.BootJar>("bootJar") {
  archiveFileName = "${project.name}.jar"
}

tasks.named<Jar>("jar") { enabled = false }
