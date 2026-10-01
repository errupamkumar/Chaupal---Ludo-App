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
cp .env.example .env            # then set CHAUPAL_IDENTITY_JWT_SECRET (openssl rand -base64 48)
docker compose up -d postgres redis
cd backend && ./gradlew build   # compile, static analysis, all tests (needs Docker)
set -a; . ../.env; set +a       # export the secret for the apps
./gradlew :api-app:bootRun --args='--spring.profiles.active=local'        # :8080
./gradlew :realtime-app:bootRun --args='--spring.profiles.active=local'   # :8085, other terminal
```

Or run the three backend apps in containers: `docker compose --profile apps up -d --build`.

| Service | URL |
|---|---|
| api-app | http://localhost:8080 (actuator on :9080) |
| realtime-app | http://localhost:8085, WebSocket `/ws/v1` (actuator on :9090) |
| Grafana | http://localhost:3000 |
| Prometheus | http://localhost:9091 |

## Try the app on the Android emulator

```bash
cd mobile && npm ci
npx react-native start                      # Metro bundler on :8081
npx react-native run-android                # builds, installs and opens the app on a running emulator
```

The emulator reaches your machine at `10.0.2.2`, so the app talks to the local api-app (:8080) and realtime-app (:8085).

To play online alone, let a pretend friend join: create a room in the app (**Play with a friend → Create a room**) and run `node tools/friend-bot.mjs join <code>`. Or let it host (`node tools/friend-bot.mjs host`) and join its code from the app.

**Windows notes**
- Put the Android SDK on a path without spaces (or point `sdk.dir` at a junction such as `D:\AndroidSdk`); with spaces, CMake shortens `clang++` to an 8.3 name and C++ linking fails.
- Testcontainers with Docker Desktop: `~/.testcontainers.properties` → `docker.host=npipe:////./pipe/dockerDesktopLinuxEngine`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md): Conventional Commits with requirement IDs, tests tagged with requirement IDs, ADRs for hard-to-reverse decisions.
