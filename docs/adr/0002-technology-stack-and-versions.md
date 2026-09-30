# ADR-0002: Technology stack and pinned versions

- Status: Accepted
- Date: 2026-10-01
- Requirements: all; overrides BRD "Technology choices" (Unity + Nakama) per build prompt §1

## Context

The build prompt replaces the BRD's Unity + Nakama with Java/Spring Boot + React Native, and asks for current stable/LTS versions pinned in an ADR. It names **Spring Boot 3.x**, but Spring Boot 3.5 (the last 3.x line) left open-source support in June 2026. On 2026-10-01 the product owner chose Spring Boot 4.1 (decision Q1 in PROGRESS.md).

## Decision

### Backend (pinned in `backend/gradle/libs.versions.toml`)

| Component | Version | Why |
|---|---|---|
| Java | 21 LTS | Required; virtual threads. |
| Gradle | 9.8.0 (wrapper, SHA-256 pinned) | Current stable; Kotlin DSL, version catalog, configuration cache. |
| Spring Boot | 4.1.1 | Current stable with OSS support (Q1). Manages Flyway 12.4, Testcontainers 2.0, JUnit 6, Jackson 3, Micrometer 1.17, OpenTelemetry 1.62, jOOQ 3.21, Lettuce 7.5, PostgreSQL JDBC 42.7. |
| Spring Modulith | 2.1.1 | Module boundaries, verification, event publication registry (outbox). Matches Boot 4.1. |
| springdoc-openapi | 3.1.1 | OpenAPI 3 for Spring Boot 4 / Spring Framework 7. |
| PostgreSQL | 16 | Pinned by the build prompt; supported to Nov 2028. |
| Redis | 7 | Pinned by the build prompt; sorted sets, streams, leases. |
| Kafka API | Redpanda (local), Kafka-compatible managed service (prod) | Single binary locally; switchable off (ADR-0006). |
| Resilience4j | 2.4.0 | Timeouts, retries, circuit breakers, bulkheads on external calls. |
| Bucket4j | 8.20.0 | Token-bucket rate limits backed by Redis. |
| ArchUnit | 1.5.1 | Architecture and compliance rules as tests. |
| jqwik | 1.10.1 | Property-based tests for rules engines. |
| JSpecify + NullAway | 1.0.1 / 0.14.2 | Compile-time null safety; Spring Framework 7 is JSpecify-annotated, so nullness flows from the framework. |
| Error Prone | 2.50.0 | Compile-time bug patterns. |
| Spotless + google-java-format | 8.10.3 / 1.36.1 | Formatting owned by a tool, not reviewers. |
| Checkstyle | 14.3.0 | Naming, size and risky-construct rules that a formatter cannot cover. |
| SpotBugs (Gradle plugin) | 6.5.12 | Bytecode-level bug detection. |
| PIT (Gradle plugin) + JUnit 5 plugin | 1.19.0 / 1.2.3 | Mutation testing for rules, economy and compliance modules. |

### Mobile (pinned in `mobile/package.json` when the app is created)

| Component | Version | Why |
|---|---|---|
| React Native | 0.87.x, bare, New Architecture + Hermes | Current stable. |
| Android toolchain | compileSdk 37, targetSdk 36, minSdk 26, build-tools 37.0.0, NDK 27.1.12297006, AGP 9.2.1 | RN 0.87 template values; minSdk raised from the template's 24 to 26 (BRD: Android 8.0+). |
| @shopify/react-native-skia | 2.13.x | Board, dice and effects rendering. |
| react-native-reanimated | 4.7.x | UI-thread animations. |
| Node.js | 22 LTS | Build tooling. |

Mobile library choices for state, networking and SDK wrappers are recorded in ADR-0005.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| Spring Boot 3.5 (as written in the prompt) | Literal compliance | No free security patches since mid-2026; newer libraries (springdoc 3, Testcontainers 2) target Boot 4. |
| **Spring Boot 4.1** | Supported; current ecosystem | Boot 4 renamed some starters (`spring-boot-starter-webmvc`) and moved to Jackson 3. |

## Consequences

- Starter names follow Boot 4 conventions; examples written for Boot 3 need translation.
- The runtime uses Boot's built-in structured logging (ECS JSON) and the OpenTelemetry starter, so no separate Logstash encoder or OTel agent is needed.
- Dependency upgrades are reviewed monthly; security patches immediately.

## New dependencies

Each row in the tables above is the one-line justification for that dependency.
