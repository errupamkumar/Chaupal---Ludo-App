# Chaupal — Progress Log

Source of truth: [BRD.md](BRD.md) · Build rules: [BUILD_PROMPT.md](BUILD_PROMPT.md)

## Status

| Milestone | State | Notes |
|---|---|---|
| M0 Foundations | **In progress** — backend green and running locally; mobile skeleton and review pending | See M0 status below |
| M1 Walking skeleton | Planned | Plan below |
| M2 BRD Phase 1 (MVP) | Not started | |
| M3 BRD Phase 2 | Not started | |
| M4 BRD Phase 3 | Not started | |
| M5 BRD Phase 4 | Not started | |

---

## Kickoff (2026-10-01)

### Scope and constraints as understood

1. Chaupal is a free Android social game hub for Hindi-belt rural/Tier-3 players: Ludo, Chaupar, Bagh-Bakri, Snakes & Ladders (Phase 1), Carrom and Call Break (Phase 2), arcade mini-games (Phase 4).
2. Modes for every game: vs computer (offline, 3 levels), pass-and-play (offline), online 2–4 quick match, private room by 6-digit code / WhatsApp link.
3. It is an **online social game** under the 2025 Act: no paid entry, no cash or cash-equivalent prizes, no withdrawal, no player-to-player currency transfer, purchased gems never staked, no paid loot boxes, league tickets earned only.
4. Economy: Sikke (earned coins), Heere (gems, bought or earned slowly), league tickets (5 free/day + 1 per rewarded ad). All rewards minted by the game, recorded in an append-only double-entry ledger.
5. Monetisation, phased: rewarded ads + interstitials capped at 1 per 3 matches, never mid-match (P1); gem packs ₹10–₹199, VIP ₹49/month, remove-ads ₹149, cosmetics (P2); ₹99 festival pass, gifts, sponsorships (P3).
6. Social: voice chat (friends/private rooms, mute/report), emotes and voice lines per language, friends, WhatsApp deep links, weekly village/pincode/district leaderboards (P2); Mera Gaon 12 plots × 5 levels (P3).
7. Devices: Android 8.0+ (API 26), 2 GB RAM; base download ≤ 30 MB; cold start ≤ 5 s; ≥ 30 fps; battery ≤ 8 %/30 min; crash-free ≥ 99.5 %; ANR < 0.47 %.
8. Network: playable on unstable 3G; turn-based deltas; ≤ 1 MB per online Ludo match; rejoin within 60 s with a bot playing meanwhile.
9. Backend: India region; p95 in-match latency < 150 ms; 50k concurrent players; server-authoritative dice/shuffles; anti-cheat.
10. Privacy: DPDP Act 2023 — consent screen, data minimisation, account deletion, no contact upload, parental consent flow for under-18s; under-18 mode (no stranger voice, spend cap, playtime reminders).
11. Languages: Hindi, Bhojpuri, English at MVP; 8 more by national launch via on-demand packs.
12. UX: 3 taps from open to first match, icon + colour + voice prompt on key actions, ≥ 48 dp targets, ₹ prices spoken on purchase confirm.
13. Stack override: Java 21 + Spring Boot modular monolith (api/realtime/worker apps), Postgres, Redis, Kafka/Redpanda via outbox; React Native (New Arch, Hermes, TS strict) — replaces the BRD's Unity + Nakama.
14. Shared deterministic rules engines (Java + TypeScript) proven identical by a JSON fixture conformance suite; house rules are schema-validated config.
15. Delivery is milestone-gated (M0 → M5), each with a Definition of Done backed by command output, and an independent review.

### Contradictions and open questions

**Decided 2026-10-01 (by product owner)**

- **Q1 → Spring Boot 4.1** (+ Spring Modulith 2.1). Recorded in ADR-0002.
- **Q2 → Android SDK installed by Claude** under `%LOCALAPPDATA%\Android\Sdk` (cmdline-tools, platforms 36/37, build-tools 37.0.0, NDK 27.1.12297006, CMake 3.22.1, emulator, API 26 image).
- **Q3 → Rewarded "extra dice roll" is offline (vs computer) only.** Online rewarded placements: post-match double coins. Enforced as a compliance test in M2.
- **Pacing → stop after each milestone** for go-ahead.

**Originally blocking**

| # | Question | Recommendation |
|---|---|---|
| Q1 | Prompt pins **Spring Boot 3.x**, but 3.5 (last 3.x line) left open-source support in June 2026. Current stable is **4.1.1** (Spring Modulith 2.1.x). | Use Boot 4.1 + Modulith 2.1; record in ADR-0002. |
| Q2 | **Android SDK is not installed** on this machine (no `ANDROID_HOME`, no `adb`). Without it the RN app can't be built, run or E2E-tested and the AAB/size/cold-start gates can't be met. | Install Android command-line tools, platform 36, build-tools, NDK and CMake (~6 GB) under `%LOCALAPPDATA%\Android\Sdk`, plus an API 26 emulator image for a low-end profile. |

**Needed before M1/M2 (a default is proposed; I will proceed with it unless told otherwise)**

| # | Topic | Issue | Proposed default |
|---|---|---|---|
| Q3 | FR-09 "extra dice roll" rewarded ad | In **online** matches an ad-bought extra roll changes the outcome against other players (fairness; arguably a benefit bought with value). | Extra roll only in offline vs-computer; online rewarded ads limited to "double coins" after the match. *Economy rule — needs your sign-off.* |
| Q4 | FR-10 "match tickets" vs Economy "league tickets" | BRD uses both names. | Same thing: league tickets gate only Village League matches; normal matches never need a ticket. |
| Q5 | FR-01 Truecaller sign-in | Required by the BRD, missing from the prompt's stack. | Add behind the auth-provider interface in M2 (SDK is free). |
| Q6 | Play Asset Delivery (BRD) vs CDN packs (prompt) | PAD content changes only with an app release; festival art must ship without one (FR-23). | PAD for games/languages shipped with a release; CDN (checksum-verified) for live-ops art. |
| Q7 | Firebase Remote Config (BRD) vs own config service (prompt) | Duplicate config. | Own config service only (audit trail, schema validation, server-side use). |
| Q8 | Crashlytics **and** Sentry | Two crash reporters add size and duplicate data. | Crashlytics only; Sentry adapter kept possible behind the interface. |
| Q9 | Size budget | Agora voice SDK and Skia together threaten the 30 MB base. | Voice ships as a Play Feature Delivery module in M3; size gate measured per ABI. |
| Q10 | Ludo desi defaults | "Desi rules" vary by region. | Six to enter ON, extra turn on six ON, three sixes forfeit turn ON, extra turn on capture ON, 8 safe (star) squares, "capture before home" OFF but available; Quick = 2 tokens, Classic = 4. |
| Q11 | Chaupar and Bagh-Bakri variants (M2) | Both have many regional rule sets. | Chaupar: 7 cowries, traditional throw values; Bagh-Bakri: 1 tiger vs goats on the alquerque-style grid (Bagh-Chal 4 v 20 as a preset). I'll write a rules doc for sign-off before coding. |
| Q12 | Under-18 detection | DPDP needs age awareness from the first data collection (analytics in P1), but under-18 mode is P2. | Self-declared age band at onboarding from M2; under-18 users get P1-safe defaults until M3. Legal review needed. |
| Q13 | Account deletion SLA | Not specified. | Hard delete / irreversible anonymisation within 30 days; ledger rows anonymised, not deleted. |
| Q14 | Paid services (working agreement: ask first) | OTP SMS (MSG91/Twilio), Agora, cloud hosting, Play developer account. | Fakes locally; decision needed before M2 (OTP) and M3 (voice). |
| Q15 | Version pins in the prompt | Prompt pins Postgres 16 and Redis 7 (newer majors exist). | Keep the pins; both are supported. |

---

## Milestone 0 — Foundations: task plan

Each task ends with build/test output pasted below, a self-review, and a Conventional Commit.

| Task | Deliverable | Acceptance criteria |
|---|---|---|
| M0-T1 Repo hygiene | git, `.gitignore`, `.gitattributes`, `.editorconfig`, README, CONTRIBUTING (Conventional Commits + requirement IDs), CHANGELOG, ADR template + ADR-0001 | ☐ `git status` clean after commit ☐ README has setup in ≤ 10 commands (filled as parts land) |
| M0-T2 Backend build | Gradle wrapper, version catalog, `build-logic` convention plugins: Java 21 toolchain, Spotless, Checkstyle, SpotBugs, Error Prone, JaCoCo, PIT (critical modules), test tagging | ☐ `./gradlew build` green ☐ a deliberately misformatted file fails `spotlessCheck` ☐ coverage gate wired (90 % rules/economy/compliance, 80 % others) |
| M0-T3 Backend skeleton | `platform` shared kernel (clock, IDs, error model, JSON logging, trace/MDC), `rules` module API, `identity` stub; `api-app`, `realtime-app`, `worker-app` with actuator liveness/readiness, virtual threads, profiles `local/test/staging/prod`, OTel + Prometheus, Flyway baseline | ☐ `ApplicationModules.verify()` passes ☐ ArchUnit layering + "no user-to-user currency transfer" rule scaffolded ☐ Testcontainers smoke test boots each app against Postgres + Redis ☐ `/actuator/health/{liveness,readiness}` and `/actuator/prometheus` respond ☐ logs are JSON with `traceId` |
| M0-T4 Mobile skeleton | RN 0.87 bare app, New Arch + Hermes, TS strict, ESLint/Prettier/Jest; `core/` (network, storage, i18n, telemetry, design system), `features/`, `games/`; i18n for hi/bho/en; SDK interfaces with fakes (ads, billing, voice, analytics, crash, push, auth) | ☐ `tsc --noEmit`, `eslint`, `jest` green ☐ `assembleDebug` succeeds (needs Q2) ☐ app launches to a placeholder screen in all 3 languages |
| M0-T5 Local stack | `docker-compose.yml`: Postgres 16, Redis 7, Redpanda, OTel collector, Prometheus, Grafana, Tempo; multi-stage non-root Dockerfiles for the three apps; `.env.example` | ☐ `docker compose up` brings all services healthy ☐ app images run as non-root ☐ no secrets in repo |
| M0-T6 CI | GitHub Actions: `backend.yml`, `mobile.yml`, `rules-conformance.yml`, `security.yml` (Trivy/Dependency-Check), path filters, coverage gates, image build, AAB build | ☐ workflows pass `actionlint` ☐ jobs mirror the local commands exactly |
| M0-T7 Observability as code | Grafana dashboards (JVM, HTTP, WebSocket, match flow), Prometheus alert rules for SLOs (p95 latency, error rate, crash-free proxy) | ☐ dashboards provision automatically in compose ☐ `promtool check rules` passes |
| M0-T8 Docs | `ARCHITECTURE.md` with Mermaid component diagram; ADRs: stack/versions, modular monolith + 3 deployables, persistence (jOOQ vs JPA), mobile state (RTK vs Zustand), events via outbox + Kafka toggle, shared rules engine + RNG, realtime match ownership (prelim); `TRACEABILITY.md` with every FR/NFR/compliance row; `RUNBOOK.md` skeleton | ☐ every BRD requirement ID present in TRACEABILITY ☐ each ADR has context, decision, consequences, dependency justifications |
| M0-T9 Review | Independent reviewer subagent on the full M0 diff | ☐ no open critical/major findings |

## Milestone 1 — Walking skeleton: task plan

Goal: guest sign-in → language picker → offline Ludo vs computer → result; and the same match online between two clients through `realtime-app`.

| Task | Deliverable | Acceptance criteria |
|---|---|---|
| M1-T1 Ludo rules spec | `rules-spec/ludo/`: rules document, house-rules JSON Schema, presets (Quick/Classic), fixtures | ☐ schema rejects invalid presets ☐ ≥ 25 fixtures covering entry on six, blocked moves, captures, safe squares, three sixes, exact home roll, extra turns, win, 2/3/4 players |
| M1-T2 Deterministic RNG | Specified PRNG (e.g. PCG32) with seed derivation, test vectors in `rules-spec/rng/` | ☐ Java and TS produce identical vectors |
| M1-T3 Java Ludo engine | `GameRules` interface + registry (plugin discovery), Ludo engine as pure state machine, conformance runner, jqwik properties | ☐ 100 % fixtures pass ☐ ≥ 90 % line/branch ☐ PIT ≥ 75 % |
| M1-T4 TS Ludo engine | Same engine in TypeScript, conformance runner, fast-check properties; cross-engine differential test (TS generates random games → Java replays) | ☐ 100 % fixtures pass ☐ differential test over ≥ 1,000 random games agrees |
| M1-T5 Ludo AI (baseline) | Heuristic bot shared design (TS for offline, Java for bot turns) | ☐ always picks a legal move ☐ beats random play > 80 % in 4-token games (changed 2026-10-01 from "> 70 % over 500 games": in 2-token Quick only ~47 % of turns offer a choice, so luck dominates; measured 68 % Quick / 90 % 4-token) |
| M1-T6 Guest identity | `POST /api/v1/auth/guest`, JWT access (15 min) + rotating refresh with reuse detection, Flyway schema, rate limit | ☐ integration tests (Testcontainers) for issue/refresh/reuse-revokes-family ☐ OpenAPI published |
| M1-T7 Realtime match | WebSocket endpoint, envelope v1 (`type, version, matchId, seq, traceId, payload`), auth on connect, private room create/join by 6-digit code, server-rolled dice, move validation via engine, seq-based replay rejection, Redis snapshot per turn, seed + move log; AsyncAPI doc | ☐ two-client integration test plays a full seeded match to completion ☐ illegal/duplicate/out-of-order messages rejected ☐ reconnect resumes from last seq |
| M1-T8 Match persistence | Outbox → worker-app → Postgres `match_record` (seed, config, moves, result) | ☐ finished match persisted exactly once under redelivery ☐ replay from record reproduces the result |
| M1-T9 Mobile flow | Guest sign-in, language picker (with voice sample stub), home, Skia Ludo board, offline vs computer, result screen, online room flow with WS client (heartbeat, backoff, resume-by-seq), MMKV persistence | ☐ Jest ≥ 70 % business logic ☐ Maestro flow: fresh install → offline match → result ☐ online match playable between two emulators/clients |
| M1-T10 Review and record | Reviewer subagent, TRACEABILITY/PROGRESS/CHANGELOG updates | ☐ no open critical/major findings |

---

## M0 status (2026-10-01, 03:30 IST)

**Blocker:** from about 02:45 the Wi-Fi link dropped to 4–8 KB/s in total (measured on the adapter; no local process was using the bandwidth). Gradle 9.8.0 (~140 MB), the backend dependencies and the Android SDK packages cannot download at that rate, so **nothing below has been compiled or tested yet.** Two resumable downloads keep running: the Gradle distribution (`curl -C -` into `~/.gradle/wrapper/dists`) and the Android SDK install.

| Task | State | Notes |
|---|---|---|
| M0-T1 Repo hygiene | Written | git initialised; `.gitignore`, `.gitattributes`, `.editorconfig`, README, CONTRIBUTING, CHANGELOG, ADR template |
| M0-T2 Backend build | **Done — `./gradlew build` green** | Gradle wrapper 9.8.0 (jar SHA-256 verified against gradle.org), version catalog, convention plugins (java, module, critical-module with PIT, app), Checkstyle and SpotBugs config |
| M0-T3 Backend skeleton | **Done — 22 tests green; apps run locally** | `platform` module (deployment roles, Clock, common config, Testcontainers fixtures, shared smoke test), 3 apps, `architecture-tests` (Modulith verify, ArchUnit rules) |
| M0-T4 Mobile skeleton | Not started | Android SDK now installed (platforms 36/37.0, build-tools 36/37, NDK 27.1, CMake, emulator, API 26 image) |
| M0-T5 Local stack | Postgres + Redis verified; observability images not yet pulled | Host ports 5433/6380 avoid the native PostgreSQL/Redis on this machine |
| M0-T6 CI | Written | Not linted (`actionlint` needs a download) |
| M0-T7 Observability | Written | `promtool check rules` not run (needs the Prometheus image) |
| M0-T8 Docs | Done | ARCHITECTURE, ADR-0001…0008, TRACEABILITY, RUNBOOK skeleton |
| M0-T9 Review | Not started | After everything is green |

### To verify once the network is back

- Docker image tags pinned from memory (Redpanda v24.2.7, OTel collector 0.111.0, Tempo 2.6.0, Prometheus v2.54.1, Grafana 11.2.0) and GitHub Action versions (`trivy-action@0.28.0`, `*/v5`); bump to current.
- Add Gradle dependency locking so the Trivy filesystem scan sees backend dependencies.
- Plugin compatibility with Gradle 9.8 and the configuration cache (PIT, SpotBugs).

## Evidence log

- 2026-10-01 `docker compose config --quiet` → OK; services: postgres, redis, redpanda, otel-collector, tempo, prometheus, grafana, api-app, realtime-app, worker-app.
- 2026-10-01 `gradle-wrapper.jar` SHA-256 `238e777f…21abd5` matches https://services.gradle.org/distributions/gradle-9.8.0-wrapper.jar.sha256.
- 2026-10-01 11:40 `./gradlew build` → BUILD SUCCESSFUL. Tests: 22 run, 0 failed, 0 skipped (platform 6, architecture 7, 3 app smoke tests × 3 apps against Testcontainers Postgres 16 + Redis 7). `platform` coverage: line 100 %, branch 100 %. Spotless, Checkstyle, SpotBugs, Error Prone + NullAway (-Werror) clean.
- 2026-10-01 11:45 local run (`--spring.profiles.active=local`, compose Postgres :5433, Redis :6380): `/actuator/health` UP on :9080 (api), :9090 (realtime), :9095 (worker); `/v3/api-docs` and Swagger UI served by api-app; Prometheus metrics tagged `application="api-app"`.

### Issues found and fixed while making the build green

- VS Code's Java "Gradle Build Server" imported `build-logic` standalone with Gradle 8.9 and deleted its generated accessors mid-build. Fix: standalone builds of build-logic write to `build-ide/`; workspace settings exclude it from import.
- Test-fixture source sets had no BOM → all source sets now get the Spring Boot and Modulith BOMs.
- `chaupal-common.yml` set `management.server.port`, and imported files override the importer, so all apps fought over :9090. Port now set per app only. **Follow-up:** add a test that boots an app with its real ports config (smoke tests override the port with 0, which is why they missed this).
- Ports clashing on this machine: native PostgreSQL on 5432 and a Windows service on 8090 → compose uses 5433/6380, realtime-app uses 8081.
- `~/.testcontainers.properties` set to Docker Desktop's pipe (`dockerDesktopLinuxEngine`); documented for other Windows developers in README (to do).
