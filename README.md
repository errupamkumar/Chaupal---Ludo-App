# Chaupal — desi games for Android

A free social game hub for rural and Tier-3 India: Ludo, Chaupar, Bagh-Bakri, Snakes & Ladders, Carrom and Call Break, with voice chat, village leaderboards and a "Mera Gaon" village-building layer. Scope and rules: [docs/BRD.md](docs/BRD.md). Current status: [docs/PROGRESS.md](docs/PROGRESS.md).

## Repository

| Path | What |
|---|---|
| `backend/` | Java 21 + Spring Boot 4.1 modular monolith (`modules/`), three deployables (`apps/`), architecture tests (`verification/`) |
| `mobile/` | React Native app, TypeScript, Android first |
| `rules-spec/` | Shared rules fixtures and house-rule JSON Schemas, run by both engines |
| `infra/` | Docker, Helm, Terraform, observability config |
| `load-tests/` | Gatling/k6 scenarios |
| `docs/` | BRD, architecture, ADRs, traceability, runbook, API specs |

## Prerequisites

JDK 21, Node.js 22, Docker (with Compose v2), Android SDK (`ANDROID_HOME`) for the mobile app.

## Run locally

```bash
cp .env.example .env                                  # local-only settings
docker compose up -d                                  # Postgres, Redis, Prometheus, Grafana, Tempo
cd backend && ./gradlew build                         # compile, static analysis, all tests
./gradlew :api-app:bootRun --args='--spring.profiles.active=local'
```

Or run the three backend apps in containers: `docker compose --profile apps up -d --build`.

| Service | URL |
|---|---|
| api-app | http://localhost:8080 (actuator on :9080) |
| realtime-app | http://localhost:8085, WebSocket `/ws/v1` (actuator on :9090) |
| Grafana | http://localhost:3000 |
| Prometheus | http://localhost:9091 |

Mobile setup is added in Milestone 0 task M0-T4.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md): Conventional Commits with requirement IDs, tests tagged with requirement IDs, ADRs for hard-to-reverse decisions.
