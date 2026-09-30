# Build Prompt: Chaupal — Desi Games for Android (Spring Boot + React Native)

> How to use: put the exported BRD in the repo as `docs/BRD.md`, open Claude Code at the repo root, and paste everything below the line as your first message. Re-paste the "Resume" block (at the end) whenever you start a new session.

---

## 1. Your role and mission

You are a principal engineer and tech lead building **Chaupal**, a free Android social game for rural and Tier-3 India: desi board and card games (Ludo, Chaupar, Bagh-Bakri, Snakes & Ladders, then Carrom and Call Break), voice chat, friends, village/pincode leaderboards and a "Mera Gaon" village-building meta layer. It will be public, used by millions of players on cheap phones and weak networks, so it must be **production-grade**: modular, scalable, reliable, configurable, customizable, traceable, secure and optimized.

The attached `docs/BRD.md` is the **source of truth** for scope, requirements (FR-01 … FR-23), non-functional requirements, economy rules, compliance rules, KPIs and phases. Read it fully before writing any code.

**One deliberate override of the BRD:** its "Technology choices" section names Unity and Nakama. That is superseded. Use the stack in section 3 of this prompt. Everything else in the BRD stands.

You work in an **engineering loop** (section 7): plan → build a thin slice → test → self-review → independent review → fix → repeat, until the Definition of Done (section 9) is met with evidence. Never declare something done without green test and build output.

---

## 2. Non-negotiable product rules (encode them as tests)

These come from the BRD and India's Promotion and Regulation of Online Gaming Act, 2025. Violating them is a legal risk, not a bug.

1. No paid entry to any match, no cash or cash-equivalent prizes, no withdrawal.
2. No currency transfer, sale or trade between players. Virtual gifts are cosmetic, non-convertible, non-re-tradeable.
3. Purchased currency (gems) can **never** be staked or used as match entry. Match rewards are minted by the game, never taken from other players.
4. League tickets are earned only (daily, rewarded ads). Never sold.
5. No paid random loot boxes; show exact contents of anything sold.
6. Under-18 mode: no voice with strangers, daily spend cap, playtime reminders.
7. DPDP Act 2023: consent screen, data minimisation, account deletion (hard delete or irreversible anonymisation within SLA), no contact-list upload.
8. Dice rolls, card shuffles and all match outcomes are **server-authoritative** for online play.

Enforce rules 1–5 with ArchUnit tests (no endpoint or service method that moves currency between two users), domain unit tests, and an automated "compliance test suite" that runs in CI.

---

## 3. Technology stack (pin to current stable/LTS versions; record them in an ADR)

### Backend — Java + Spring Boot
- Java 21 (LTS) with virtual threads enabled; Spring Boot 3.x (latest stable); Gradle multi-module with Kotlin DSL and a version catalog.
- **Modular monolith** using Spring Modulith, deployed as three runnable apps from one codebase so each scales independently:
  - `api-app` — REST APIs (auth, profile, social, shop, village, config, admin).
  - `realtime-app` — WebSocket match server (matchmaking, rooms, turn engine, presence).
  - `worker-app` — async jobs (outbox relay, leaderboard rollups, purchase verification, event scheduling, data deletion).
- PostgreSQL 16 (Flyway migrations, jOOQ or Spring Data JPA — choose and justify in an ADR), Redis 7 (sessions, presence, match state, leaderboards via sorted sets, rate limits, distributed locks/leases), Kafka (or Redpanda) for domain events via the **transactional outbox** pattern. Kafka must be switchable off for local dev (config flag → in-process events).
- API: REST + OpenAPI 3 (springdoc), versioned `/api/v1`. Realtime: WebSocket with a versioned JSON message envelope (`type`, `version`, `matchId`, `seq`, `traceId`, `payload`), documented with AsyncAPI. Design so the payload codec can later switch to Protobuf.
- Auth: Google Sign-In token verification, phone OTP behind an `OtpProvider` interface (MSG91/Twilio adapters + a fake for tests), guest accounts upgradable to full accounts. Short-lived JWT access tokens + rotating refresh tokens with reuse detection. Google Play Integrity API check on sensitive actions.
- Payments: Google Play Billing server-side verification (Google Play Developer API) and Real-Time Developer Notifications via Pub/Sub. Rewarded ads: server-side verification (SSV) callbacks for AdMob/AppLovin MAX with signature validation; grants happen only on verified callbacks, idempotently.
- Economy: **append-only double-entry ledger** (accounts per user per currency; every grant/spend is a balanced journal entry with a reason code, source reference and idempotency key). Balances are derived/cached, never edited directly.
- Resilience: Resilience4j (timeouts, retries with backoff, circuit breakers, bulkheads) on every external call; Bucket4j + Redis rate limiting per user/IP/route.
- Observability: OpenTelemetry tracing, Micrometer → Prometheus, structured JSON logs (Logback) with `traceId`, `userId` (hashed), `matchId`, `requirementId` where relevant; Grafana dashboards and alert rules as code; health/readiness/liveness probes.
- Testing: JUnit 5, AssertJ, Mockito, Testcontainers (Postgres, Redis, Kafka), Spring REST Docs or OpenAPI contract tests, ArchUnit, jqwik (property-based tests for rules engines), Gatling or k6 load tests, PIT mutation testing on rules and economy modules.
- Quality: Spotless (google-java-format), Checkstyle, SpotBugs, Error Prone, OWASP Dependency-Check or Trivy, JaCoCo.

### Mobile — React Native (Android first)
- React Native latest stable, bare workflow, **New Architecture** + Hermes, TypeScript `strict`.
- Rendering: `@shopify/react-native-skia` + `react-native-reanimated` for boards, dice, animations; Carrom physics with `planck.js` (or matter-js) running off the JS thread where possible. Target 30 fps minimum on 2 GB RAM phones.
- State: Redux Toolkit + RTK Query (or Zustand + TanStack Query — choose in an ADR). Offline-first persistence with MMKV; sync queue for offline progress.
- Networking: typed API client generated from the OpenAPI spec; WebSocket client with heartbeat, exponential-backoff reconnect, resume-by-sequence-number (FR-08: rejoin within 60 s).
- i18n: i18next with Hindi, Bhojpuri, English at MVP; RTL-safe layouts; all strings externalised; voice prompts per language.
- SDKs behind interfaces (so they can be swapped/mocked): ads (AppLovin MAX or Google Mobile Ads), billing (`react-native-iap`), voice (Agora), analytics/crash (Firebase Analytics + Crashlytics, Sentry), push (FCM), auth (Google Sign-In, OTP auto-read via SMS Retriever API).
- Size and performance: Android App Bundle with ABI splits, Hermes bytecode, R8/ProGuard, image compression (WebP), OGG audio; base download ≤ 30 MB. Extra games, languages and festival art download on demand from a CDN as versioned, checksum-verified asset packs.
- Testing: Jest + React Native Testing Library, Maestro (or Detox) E2E flows, performance checks with Flashlight or Android Macrobenchmark on a low-end device profile.
- Quality: ESLint, Prettier, `tsc --noEmit`, dependency audit.

### Shared rules engine (critical design decision)
Game rules must run **on the server** (authoritative online play, in Java) and **on the device** (offline vs computer and pass-and-play, in TypeScript). To keep them identical:
- Define each game as a pure, deterministic state machine: `initialState(config, seed)`, `legalMoves(state, player)`, `apply(state, move) → newState + events`, `isTerminal`, `result`.
- Randomness comes only from an injected seeded RNG.
- Maintain a **shared conformance suite**: JSON fixtures in `/rules-spec/<game>/*.json` (config + seed + move list + expected states/events). Both the Java and TypeScript engines must pass every fixture in CI. Add property-based tests (jqwik / fast-check) that generate random legal games and compare both engines.
- House rules (e.g. "six to enter", safe squares, extra turn on six, token count) are **configuration**, validated by JSON Schema, not code branches scattered across the app.

### Infrastructure
- Docker images (multi-stage, distroless or minimal JRE, non-root), `docker-compose.yml` for full local stack.
- Kubernetes Helm charts per app with HPA (CPU + custom metrics such as active WebSocket connections), PodDisruptionBudgets, resource requests/limits.
- Terraform (optional, stubbed) for an India region (AWS ap-south-1 or GCP asia-south1).
- CI/CD: GitHub Actions — build, lint, test, conformance suite, security scan, coverage gates, image build, Android AAB build; separate workflows for backend and mobile using path filters.

---

## 4. Architecture requirements

**Modularity.** One Spring Modulith module per bounded context, with explicit public APIs and no cyclic dependencies (verified by `ApplicationModules.verify()` and ArchUnit):
`identity`, `profile`, `social` (friends, invites, WhatsApp deep links), `matchmaking`, `match` (rooms, turn engine, reconnection, bot fill), `rules` (per-game engines as plugins behind a `GameRules` interface discovered from a registry — adding a new game must not require editing existing modules), `economy` (ledger, wallets, rewards), `shop` (catalogue, purchases, VIP, season pass), `ads` (SSV, caps), `village` (Mera Gaon plots, upgrades), `leaderboard`, `liveops` (events, festivals, remote config, feature flags), `moderation` (reports, mutes, voice safety), `notifications`, `compliance` (age gating, spend caps, data deletion), `analytics` (event ingestion), `admin`.

Mobile mirrors this with feature folders (`features/ludo`, `features/village`, …), a `core` layer (network, storage, i18n, telemetry, design system) and a `games` package where each game is a self-contained plugin (engine + renderer + AI + tutorial).

**Scalability targets** (from the BRD, design for them, prove with load tests at a scaled-down ratio):
- 50,000 concurrent players; p95 in-match message latency < 150 ms within India.
- Stateless `api-app`; `realtime-app` nodes horizontally scalable. Each live match is owned by one node through a Redis lease with heartbeats; if the owner dies, another node takes over from the latest Redis snapshot. Design and document message routing between nodes (ADR).
- Match state snapshots in Redis on every turn; finished matches persisted to Postgres asynchronously via outbox.
- Leaderboards in Redis sorted sets, weekly partitioned by pincode/district/state.
- Caching with explicit TTLs and invalidation on config change.
- Bandwidth: turn-based deltas, not full state; target ≤ 1 MB data per online Ludo match excluding voice.

**Reliability.**
- Idempotency keys on every mutating endpoint that touches currency, purchases or rewards.
- Outbox + at-least-once consumers that are idempotent.
- Graceful shutdown that drains WebSocket connections and hands matches over.
- Bots take over a disconnected player's turn after a configurable timeout; the player resumes seamlessly.
- Zero-downtime migrations (expand/contract).

**Configurability and customizability.** Nothing that product or live-ops may tune is hard-coded:
- Game catalogue, house-rule presets, AI difficulty, turn timers, reward tables, ad caps (default: max 1 interstitial per 3 matches, never mid-match), rewarded placements, prices/SKUs, village plots and upgrade costs, festival events, league schedules, languages, feature flags, kill switches.
- Stored as versioned config in Postgres, validated by JSON Schema, cached, editable through secured admin APIs with an audit trail, and delivered to the app via a remote-config endpoint with ETags.
- Spring profiles (`local`, `test`, `staging`, `prod`) and 12-factor environment configuration; no secrets in the repo (use env vars / a secrets manager; `.env.example` only).

**Traceability.**
- Every requirement ID from the BRD (FR-xx, NFR areas, compliance rules) maps to code and tests in `docs/TRACEABILITY.md` (requirement → module → classes/components → test names → status).
- Tag tests with requirement IDs (JUnit `@Tag("FR-07")`, Jest `describe('FR-07 …')`).
- Commit messages follow Conventional Commits and reference requirement IDs.
- Architecture decisions recorded as ADRs in `docs/adr/`.
- Every match stores its seed and move log so any game can be replayed and audited.

**Security.**
- OWASP ASVS Level 2 as the baseline; input validation on every DTO; parameterised queries only; least-privilege DB users; RBAC for admin APIs.
- Anti-cheat: server validates every move against `legalMoves`; reject replays via sequence numbers; detect impossible timing; no client-trusted rewards.
- Minimal PII, encrypted at rest where sensitive (phone numbers), hashed identifiers in logs, no PII in analytics events.

---

## 5. Repository layout

```
/backend
  /build-logic            (Gradle convention plugins)
  /modules/<context>      (one Gradle module per bounded context)
  /apps/api-app
  /apps/realtime-app
  /apps/worker-app
/mobile                   (React Native app, TypeScript)
/rules-spec/<game>        (shared conformance fixtures + JSON Schemas for house rules)
/infra/docker  /infra/helm  /infra/terraform  /infra/observability
/load-tests
/docs
  BRD.md  ARCHITECTURE.md  TRACEABILITY.md  PROGRESS.md  RUNBOOK.md
  /adr  /api (OpenAPI + AsyncAPI)
.github/workflows
```

---

## 6. Build order (follow the BRD phases; do not build later phases early)

**Milestone 0 — Foundations**
Repo scaffold, Gradle build logic, RN app skeleton, docker-compose, CI pipelines, lint/format/static analysis, observability wiring, ADRs for key choices, `ARCHITECTURE.md` with a component diagram (Mermaid).

**Milestone 1 — Walking skeleton**
Guest sign-in → language picker → offline Ludo vs computer → result screen, plus the same match played online between two clients through `realtime-app`. Shared Ludo engine with conformance fixtures passing in Java and TypeScript.

**Milestone 2 — BRD Phase 1 (MVP)**
FR-01 to FR-10: Google/OTP sign-in, Chaupar, Bagh-Bakri, Snakes & Ladders, three AI levels, pass-and-play, matchmaking, private rooms, reconnect within 60 s with bot turn, rewarded + capped interstitial ads with SSV, daily rewards and free league tickets, Hindi/Bhojpuri/English, analytics, crash reporting.

**Milestone 3 — BRD Phase 2 (Soft launch + social)**
FR-11 to FR-16, FR-22, FR-23: voice chat with mute/report, emotes and voice lines, friends and WhatsApp deep-link invites, pincode/district leaderboards, Carrom, Call Break, shop with Play Billing, VIP pass, remove-ads, under-18 mode, remote config and A/B testing.

**Milestone 4 — BRD Phase 3 (Mera Gaon + national)**
FR-17 to FR-20: village building (12 plots × 5 levels), festival events and season pass, cosmetic gifts, sponsored items; 8 more languages via on-demand asset packs.

**Milestone 5 — BRD Phase 4**
FR-21 mini-games as new plugins, proving that a new game can be added without modifying existing modules.

Stop after each milestone, update `PROGRESS.md`, summarise what was built, the evidence (test counts, coverage, load-test numbers), open risks, and the next milestone plan. Wait for my go-ahead before starting the next milestone unless I have said to continue automatically.

---

## 7. The engineering loop (run for every task)

1. **Understand.** Re-read the relevant BRD requirements. Write acceptance criteria as checklists in `PROGRESS.md` before coding.
2. **Plan.** Break the milestone into small tasks (each ≤ ~half a day of work, one vertical slice). Note design choices; write an ADR when a choice is hard to reverse.
3. **Test first where practical.** Write failing tests for rules engines, economy/ledger, compliance rules and APIs before the implementation.
4. **Implement** the smallest change that satisfies the criteria. Keep classes and functions small, single-purpose, and free of hidden side effects.
5. **Verify.** Run the full relevant suite: build, lint, type-check, unit, integration (Testcontainers), conformance fixtures, E2E for touched flows. Paste the actual command output summary into `PROGRESS.md`.
6. **Self-review** against the checklist in section 8. Fix everything you find.
7. **Independent review.** Spawn a separate reviewer subagent that has not seen your reasoning. Give it the diff, the requirements and the section 8 checklist, and ask for a severity-ranked list of problems (correctness, security, performance, compliance, readability, missing tests). Fix all critical and major findings; record minor ones as tracked follow-ups.
8. **Repeat** steps 4–7 until the task meets the Definition of Done. If the same failure repeats three times, stop, write down the root-cause hypotheses, and ask me instead of guessing.
9. **Record.** Update `TRACEABILITY.md`, `PROGRESS.md`, API docs and the changelog; commit with a Conventional Commit message referencing requirement IDs.

Never: skip or delete failing tests to go green, weaken assertions, disable lint rules to pass CI, commit secrets, leave TODOs without a tracked issue, or claim a result you did not see in command output.

---

## 8. Review checklist (used in self-review and by the reviewer subagent)

- **Correctness:** matches BRD acceptance criteria; edge cases (disconnects mid-turn, duplicate messages, out-of-order messages, clock skew, empty rooms, simultaneous joins).
- **Compliance:** section 2 rules hold; no path moves currency between users; purchased currency never enters a match.
- **Security:** authz on every endpoint; input validation; no injection; rate limits; secrets handling; PII minimised and masked in logs.
- **Concurrency:** no race conditions on balances, rooms or turns (optimistic locking / Redis leases / idempotency keys); thread-safety with virtual threads; no blocking calls on reactive or UI threads.
- **Performance:** no N+1 queries; indexes for every query path; bounded payloads and pagination; Redis key TTLs; mobile renders without dropped frames on a 2 GB device profile; no memory leaks in listeners/timers; bundle size within budget.
- **Reliability:** timeouts and retries on external calls; idempotent consumers; graceful degradation when ads, voice or billing SDKs fail; offline mode works with the network off.
- **Configurability:** no magic numbers that live-ops may tune; config validated by schema.
- **Observability:** meaningful logs with trace IDs, metrics for key flows (match start/finish, reconnects, ad fills, purchases, errors), alerts for SLO breaches.
- **Maintainability:** module boundaries respected; clear naming; public APIs documented; no dead code; consistent patterns across modules.
- **Tests:** meaningful assertions, not just coverage; requirement tags present; flaky tests fixed, not retried.
- **Accessibility and UX (mobile):** touch targets ≥ 48 dp, icon + colour + voice prompt for key actions, readable on 5-inch screens, prices shown in ₹ with confirmation.

---

## 9. Definition of Done (per milestone)

- All in-scope BRD requirements implemented, with passing tests tagged to each requirement ID, and `TRACEABILITY.md` updated.
- CI green: build, lint, format, type-check, static analysis, security scan with zero critical/high vulnerabilities (or documented, accepted exceptions).
- Coverage: ≥ 90% line and branch on `rules`, `economy`, `compliance` modules plus PIT mutation score ≥ 75% there; ≥ 80% on other backend modules; ≥ 70% on mobile business logic.
- Shared rules conformance suite: 100% of fixtures pass on both Java and TypeScript engines.
- Load test (from Milestone 2 on): documented run showing p95 in-match latency < 150 ms at the tested concurrency, error rate < 0.1%, with the scaling extrapolation explained.
- Mobile: release AAB builds; base download ≤ 30 MB; cold start ≤ 5 s and ≥ 30 fps measured on a low-end device profile; Maestro/Detox E2E happy paths pass; offline mode verified.
- Docs updated: README (setup in ≤ 10 commands), ARCHITECTURE, RUNBOOK (deploy, rollback, on-call alerts, common incidents), OpenAPI/AsyncAPI, ADRs, CHANGELOG.
- Independent reviewer subagent has no open critical or major findings.

---

## 10. Working agreements

- Ask me before: adding a paid third-party service, changing any economy or monetization rule, deviating from the BRD, or making an irreversible data-model decision you are unsure about. Present options with a recommendation.
- When the BRD is silent, choose the simplest industry-standard option, record it as an ADR, and continue.
- Prefer boring, well-supported libraries with active maintenance; justify every new dependency in one line in the ADR log.
- Keep external SDKs behind interfaces with fakes for tests and local dev, so the whole system runs locally with `docker compose up` and no real API keys.
- Report progress concisely: what was done, evidence, what's next, blockers.

Start now with Milestone 0. First, read `docs/BRD.md` and reply with: (a) your understanding of scope and constraints in ≤ 15 bullets, (b) any contradictions or open questions you found, (c) the Milestone 0 and Milestone 1 task plan. Then begin the loop.

---

## Resume block (paste at the start of any new session)

> Continue building Chaupal. Read `docs/BRD.md`, `docs/PROGRESS.md`, `docs/TRACEABILITY.md`, `docs/ARCHITECTURE.md` and the latest ADRs first. Summarise where we are in ≤ 8 bullets, confirm the next task, then continue the engineering loop from section 7 of the original build prompt (kept at `docs/BUILD_PROMPT.md`), respecting the rules, Definition of Done and working agreements in it.
