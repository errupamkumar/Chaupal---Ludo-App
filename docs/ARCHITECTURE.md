# Chaupal Architecture

Chaupal is one Android app talking to one backend codebase that runs as three deployables. Game rules exist twice, in Java and TypeScript, and a shared fixture suite proves the two behave the same. This page is the map; decisions and their reasons are in [adr/](adr/README.md).

## System context

```mermaid
flowchart LR
  player([Player on Android]) --> app[Chaupal app<br/>React Native]
  app -- REST /api/v1 --> lb[Load balancer / ingress<br/>India region]
  app -- WebSocket /ws/v1 --> lb
  app -- asset packs --> cdn[(CDN + Play Asset Delivery)]
  app --> sdks[Ads · Billing · Voice · Analytics · Push SDKs]

  lb --> api[api-app]
  lb --> rt[realtime-app × N]

  api --> pg[(PostgreSQL 16)]
  api --> redis[(Redis 7)]
  rt --> redis
  rt --> pg
  worker[worker-app] --> pg
  worker --> redis
  api & rt & worker <--> kafka[(Kafka / Redpanda<br/>optional)]

  api --> ext[Google Sign-In · OTP provider<br/>Play Developer API · Play Integrity]
  worker --> ext2[Play RTDN via Pub/Sub · Ad SSV callbacks]
  api & rt & worker --> obs[OpenTelemetry → Tempo · Prometheus · Grafana]
```

## Backend building blocks

```mermaid
flowchart TB
  subgraph apps[Deployables — thin, assemble modules]
    A[api-app<br/>roles: api]
    R[realtime-app<br/>roles: realtime]
    W[worker-app<br/>roles: worker]
  end

  subgraph modules[Bounded-context modules — com.chaupal.*]
    identity & profile & social
    matchmaking & match & rules
    economy & shop & ads & village
    leaderboard & liveops & moderation
    notifications & compliance & analytics & admin
  end

  platform[platform — shared kernel<br/>roles · time · defaults · test fixtures]

  apps --> modules
  modules --> platform
```

- **Module = bounded context.** One Gradle module and one Java package per context (`com.chaupal.<context>`). Other modules may use only its root package (its public API) or named interfaces. Spring Modulith and ArchUnit enforce this in `verification/architecture-tests`. Modules are added in the milestone that first needs them.
- **Deployment roles.** Adapters (REST, WebSocket, jobs) are switched on by `@ConditionalOnDeploymentRole`; each app enables one role, and local runs can enable all three ([ADR-0003](adr/0003-modular-monolith-and-deployables.md)).
- **Data.** PostgreSQL with one schema per module, Flyway migrations, jOOQ ([ADR-0004](adr/0004-persistence-jooq.md)). Redis for sessions, presence, live match state, leaderboards, rate limits and leases.
- **Events.** Transactional outbox via Spring Modulith's event publication registry; Kafka externalization is a config switch ([ADR-0006](adr/0006-domain-events-outbox.md)).
- **Realtime.** Any-node WebSocket connections; one owner per match by Redis lease; snapshots every turn; resume by sequence number ([ADR-0008](adr/0008-realtime-match-ownership-and-routing.md)).

## Online match flow (target design)

```mermaid
sequenceDiagram
  participant C1 as Client A
  participant N1 as realtime node 1 (owner)
  participant Rd as Redis
  participant N2 as realtime node 2
  participant C2 as Client B
  C1->>N1: join(room code)
  N1->>Rd: SET match:{id}:owner NX PX
  C2->>N2: join(room code)
  N2->>Rd: XADD match:{id}:in (join)
  Rd-->>N1: intent
  C1->>N1: roll (seq 7)
  N1->>N1: rules.apply(state, roll) — HMAC-SHA256 RNG
  N1->>Rd: SET snapshot, PUBLISH match:{id}:out (seq 8)
  Rd-->>N2: event seq 8
  N1-->>C1: event seq 8
  N2-->>C2: event seq 8
```

## Rules engines

Pure state machines with identical contracts in Java and TypeScript, seeded HMAC-SHA256 RNG, house rules as schema-validated config, and a shared fixture suite in `rules-spec/` ([ADR-0007](adr/0007-shared-rules-engine-and-rng.md)).

## Mobile

```
mobile/src/
  core/        network (REST client, WebSocket), storage (MMKV), i18n, telemetry, design system, SDK interfaces + fakes
  features/    onboarding, home, lobby, results, shop, village, … (screens + slices)
  games/<game> engine (pure TS) · renderer (Skia) · AI · tutorial — self-contained plugin
```

State is Redux Toolkit + RTK Query with MMKV persistence and an idempotent offline sync queue ([ADR-0005](adr/0005-mobile-state-and-networking.md)).

## Cross-cutting

| Concern | Approach |
|---|---|
| Observability | OpenTelemetry traces, Micrometer → Prometheus, ECS JSON logs with trace IDs; actuator on a separate management port |
| Configuration | `chaupal-common.yml` + per-app `application.yml`; Spring profiles `local`, `test`, `staging`, `prod`; environment variables for anything environment-specific; live-ops config in Postgres (M3) |
| Security | OWASP ASVS L2 baseline; JWT access + rotating refresh tokens; RBAC for admin; rate limits; server validates every move |
| Compliance | Rules CR-1 … CR-8 enforced as ArchUnit, domain and compliance tests (see [TRACEABILITY.md](TRACEABILITY.md)) |
