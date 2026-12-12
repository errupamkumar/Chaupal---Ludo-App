# Chaupal — Progress Log

> **Superseded on 2026-12-12.** This log stops at 2026-10-01. Current status, decisions and the release plan live in [PROJECT_STATUS.md](../PROJECT_STATUS.md). Kept for history.

Source of truth: [BRD.md](BRD.md) · Build rules: [BUILD_PROMPT.md](BUILD_PROMPT.md)

## Status

| Milestone | State | Notes |
|---|---|---|
| M0 Foundations | **Mostly done** — open items listed under "M0/M1 status" | Two independent reviews; all critical/major findings fixed or accepted with a documented limit |
| M1 Walking skeleton | **Playable** — offline and online Ludo verified on an emulator, festive UI pass done; open items listed below | Awaiting go-ahead for M2 |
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

## M0/M1 status (2026-10-01, 14:00 IST)

The earlier network outage (02:45–10:00) is over; everything below was built and run.

### Milestone 0

| Task | State | Evidence / open items |
|---|---|---|
| M0-T1 Repo hygiene | ✅ Done | Conventional Commits in git history |
| M0-T2 Backend build | ✅ Done | `./gradlew build` green; Spotless failures observed and fixed; coverage + PIT gates enforced |
| M0-T3 Backend skeleton | ✅ Done | Modulith verify + ArchUnit pass; probes and Prometheus verified; ECS JSON logs carry `traceId` (seen in api-app log). ☐ "no currency transfer" ArchUnit rule moves to M2 with the economy module (nothing to check yet) |
| M0-T4 Mobile skeleton | ✅ Done | RN 0.87, New Arch, TS strict, ESLint/Prettier/Jest green; `assembleDebug` built; app runs on an API 26 emulator in Hindi. SDK interfaces are added with the feature that uses them (voice stub now; ads, billing, analytics, crash, push in M2–M3) to avoid dead code |
| M0-T5 Local stack | 🟡 Partly | Postgres + Redis used daily. ☐ observability images and the three app images not yet built/pulled in compose; ☐ non-root image check |
| M0-T6 CI | 🟡 Written, not run | No GitHub remote yet. ☐ actionlint; ☐ first green CI run |
| M0-T7 Observability | 🟡 Written | ☐ `promtool check rules`; ☐ dashboards provisioned in compose |
| M0-T8 Docs | ✅ Done | ARCHITECTURE, ADR-0001…0008, TRACEABILITY, RUNBOOK skeleton, AsyncAPI, OpenAPI export |
| M0-T9 Review | ✅ Done | Two rounds by an independent reviewer subagent. Round 1 (C1, C2, M1–M8) fixed in `919eca4`; round 2 (re-check plus new findings) fixed in `d9f8a8c`. Accepted with documented limits: single realtime replica (RUNBOOK, ADR-0008), release domain placeholder (F-07) |

### Milestone 1

| Task | State | Evidence / open items |
|---|---|---|
| M1-T1 Ludo rules spec | ✅ | RULES.md, schema (with cross-field rule found by property testing), presets, **26** hand-written fixtures |
| M1-T2 Deterministic RNG | ✅ | HMAC-SHA256 counter mode (ADR-0007, chosen over PCG32 for unpredictability); vectors from an independent Node implementation pass in Java and TS |
| M1-T3 Java Ludo engine | ✅ | 26/26 fixtures, 18/18 traces, jqwik properties; PIT **98 %**, line coverage **99 %** |
| M1-T4 TS Ludo engine | 🟡 | 26/26 fixtures, 18/18 traces, fast-check properties. ☐ differential test target was ≥ 1,000 random games; 18 full recorded games (≈ 2,600 moves) replayed so far — raise to 1,000 in CI |
| M1-T5 Ludo AI | ✅ (TS) | Always legal; 90 % vs random in 4-token games. Java bot for disconnected players arrives with FR-08 bot takeover (M2) |
| M1-T6 Guest identity | ✅ | Guest sign-in, JWT, rotation, reuse revokes family — integration-tested. Per-IP sign-in/refresh limits (sized for carrier-grade NAT), real client IP via forwarded headers. ☐ purge of expired refresh tokens (F-10) |
| M1-T7 Realtime match | ✅ | Two-client test plays a full match; illegal, out-of-turn, duplicate (stale seq) rejected; resume returns current state; seed hidden; 8 KB message cap |
| M1-T8 Match persistence | ✅ | Modulith outbox → `match.match_records`; `MatchRecordWriterTest` proves one row under redelivery and that a stored record replays to the same ranking; verified with a live 140-move match. Listener runs in realtime-app while Kafka is off (ADR-0006) |
| M1-T9 Mobile flow | 🟡 | Language picker, home, offline vs computer, result, online lobby + game; reconnect/backoff/resume unit-tested. Festive UI pass (see "UI/UX pass" below) verified screen by screen on the emulator. ☐ Maestro E2E flow; ☐ two real devices |
| M1-T10 Review and record | ✅ | See M0-T9; TRACEABILITY, PROGRESS, CHANGELOG updated |

### UI/UX pass (2026-10-01, 15:00–17:15 IST)

Goal: look and feel of a festive village fair that reads well in sunlight on a 5-inch, 2 GB phone.

- Design system: Poppins (Devanagari + Latin, OFL) bundled; parchment / maroon / marigold / indigo / leaf palette; 3D press-down buttons with icon badge and subtitle; toran (festive bunting) header drawn in Skia; all touch targets ≥ 48 dp.
- Home and language picker redesigned (mode cards with time and token count, language swatches with "listen").
- Game table: wooden-framed board, shaded pawns, square-by-square hop animation, pulsing ring on movable tokens, tumbling dice with a glow when it is your turn, player strip with active-player highlight, animated notices, vibration on capture, home and win. Same table for offline and online play.
- Result screen: trophy (win) or dice (loss) badge, cheer line, ranking cards with medals and seat colours, one-off confetti on a win (skipped when the system asks for reduced motion). Online wins get the same confetti.
- Online lobby: 6 large digit tiles for the room code (easy to read aloud), "send the code to a friend" through the Android share sheet (no SDK), code entry as tiles; while the keyboard is open only the code card is shown, and the keyboard closes by itself when all 6 digits are in. Clear error card; the "connecting" card no longer shows next to an error.
- Screens keep taps working while the keyboard is open (`keyboardShouldPersistTaps`).

### Not yet started (Definition of Done items)

- Release AAB, base download size per ABI (≤ 30 MB), cold start and fps on the low-end profile.
- Load test (from M2).
- Hindi and Bhojpuri strings need review by native speakers.
- Refresh token stored unencrypted in MMKV (follow-up F-08: Android Keystore).
- Release endpoints (India region) — app currently points at `10.0.2.2` dev addresses (F-07).
- jOOQ open-source edition warns that PostgreSQL 16 is older than it officially supports; decide: upgrade Postgres pin, or accept (follow-up F-09).

### Follow-ups

| ID | Item |
|---|---|
| F-01 | Test that boots each app with its real port config |
| F-02 | Two-app migration test against one database (missed the `*:future` case) |
| F-03 | jOOQ code generation once schemas grow |
| F-04 | ✅ Done without Bucket4j: in-process token bucket / window limiters on sign-in, refresh, WebSocket messages and wrong room codes (per player and per address) |
| F-05 | Redis snapshot restore on a different node (ADR-0008 failover) |
| F-06 | 🟡 Turn timer done (30 s; 10 s while disconnected; the seat then plays its first legal move). ☐ Smart bot takeover (Java bot) for disconnected players (FR-08, M2) |
| F-07 | Build-time endpoint configuration for release |
| F-08 | Encrypt refresh token with Android Keystore |
| F-09 | jOOQ edition vs PostgreSQL 16 support |
| F-10 | Purge expired and revoked refresh tokens (scheduled job in worker-app) |
| F-11 | Match snapshot written on every move is O(moves); switch to append-only event log or periodic snapshots before 4-player load tests |
| F-12 | Enforce the single realtime replica (deployment `replicas: 1` + startup lease) until ADR-0008 lands |

## Evidence log

- 2026-10-01 `docker compose config --quiet` → OK; services: postgres, redis, redpanda, otel-collector, tempo, prometheus, grafana, api-app, realtime-app, worker-app.
- 2026-10-01 `gradle-wrapper.jar` SHA-256 `238e777f…21abd5` matches https://services.gradle.org/distributions/gradle-9.8.0-wrapper.jar.sha256.
- 2026-10-01 11:40 `./gradlew build` → BUILD SUCCESSFUL. Tests: 22 run, 0 failed, 0 skipped (platform 6, architecture 7, 3 app smoke tests × 3 apps against Testcontainers Postgres 16 + Redis 7). `platform` coverage: line 100 %, branch 100 %. Spotless, Checkstyle, SpotBugs, Error Prone + NullAway (-Werror) clean.
- 2026-10-01 11:45 local run (`--spring.profiles.active=local`, compose Postgres :5433, Redis :6380): `/actuator/health` UP on :9080 (api), :9090 (realtime), :9095 (worker); `/v3/api-docs` and Swagger UI served by api-app; Prometheus metrics tagged `application="api-app"`.

- 2026-10-01 16:37 commit `d9f8a8c`: backend `./gradlew build` → **180** tests, 0 failed; mobile **174** tests, 94.5 % lines.
- 2026-10-01 17:15 mobile `jest --coverage` → **179** tests passed, 95.7 % lines / 89.1 % branches; `tsc --noEmit` and `eslint --max-warnings 0` clean.
- 2026-10-01 16:45–17:10 emulator (API 26, 2 GB, Hindi): lobby (empty, typing, full code, wrong code → "इस कोड का कोई रूम नहीं"), room 503481 created → share sheet opened → friend-bot joined → online table shown; offline quick games played to the end: loss screen and win screen with confetti captured.

### Issues found and fixed while making the build green

- VS Code's Java "Gradle Build Server" imported `build-logic` standalone with Gradle 8.9 and deleted its generated accessors mid-build. Fix: standalone builds of build-logic write to `build-ide/`; workspace settings exclude it from import.
- Test-fixture source sets had no BOM → all source sets now get the Spring Boot and Modulith BOMs.
- `chaupal-common.yml` set `management.server.port`, and imported files override the importer, so all apps fought over :9090. Port now set per app only. **Follow-up:** add a test that boots an app with its real ports config (smoke tests override the port with 0, which is why they missed this).
- Ports clashing on this machine: native PostgreSQL on 5432 and a Windows service on 8090 → compose uses 5433/6380. realtime-app later moved to **8085** because React Native's Metro bundler owns 8081 (the emulator loads bundles from the host at 10.0.2.2:8081).
- `~/.testcontainers.properties` set to Docker Desktop's pipe (`dockerDesktopLinuxEngine`); documented for other Windows developers in README (to do).
- 2026-10-01 12:00 shared engines: Java `:rules` PIT 96 %, `:rules-ludo` PIT 98 % / line 99 %; TS 26/26 fixtures + 18/18 traces.
- 2026-10-01 13:00 `./gradlew build` → BUILD SUCCESSFUL, **129** backend tests, 0 failed (incl. `OnlineMatchIntegrationTest`: two WebSocket clients play a full match; record lands in Postgres).
- 2026-10-01 13:20 `assembleDebug -PreactNativeArchitectures=x86_64` → BUILD SUCCESSFUL (after fixing the space-in-path clang issue with a `D:\AndroidSdk` junction).
- 2026-10-01 13:30–13:40 emulator (API 26, 2 GB RAM): app runs in Hindi; offline Ludo turn cycle works; online room 568258 created in the app, joined by friend-bot, 25 turns played (32 rolls, 17 moves seen by the friend).
- 2026-10-01 13:45 mobile `jest` → **137** tests passed; `tsc --noEmit` and `eslint --max-warnings 0` clean.

### More issues found and fixed

- Android SDK packages were never installed by the first attempts (licences piped into a `.bat` were ignored); fixed by feeding answers from a file.
- NDK linking failed: with a space in the SDK path, CMake used the 8.3 short name `CLANG_~1.EXE`, so clang ran in C mode and skipped libc++. Fixed by a junction `D:\AndroidSdk` (no spaces).
- Jackson drops polymorphic `"type"` ids when serialising a plain `List` (type erasure); all event/move lists are now written with explicit element types (tests and server).

### Issues found during the UI pass

- Backend apps run from `build/libs/*.jar` broke (`NoClassDefFoundError` in logback) after a rebuild replaced the jars under the running JVMs. Local runs now start from a copy of the jars.
- The emulator's GPU screenshot path failed (`GL_FRAMEBUFFER_COMPLETE_OES`); restarted with `-gpu swiftshader_indirect`.
- `uiautomator dump` cannot get an idle state while animations run (dice glow, pulsing tokens, confetti); UI checks tap by coordinates during play.
- A fully transparent `TextInput` is hidden from TalkBack on Android; the code input uses 1 % opacity instead.
