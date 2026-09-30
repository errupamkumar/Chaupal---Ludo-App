# ADR-0006: Domain events through a transactional outbox, with Kafka switchable

- Status: Accepted
- Date: 2026-10-01
- Requirements: build prompt §3 (transactional outbox; Kafka switchable off locally), §4 Reliability

## Context

Contexts react to each other's facts (match finished → rewards, leaderboard, analytics). A state change and the event announcing it must never diverge: no reward without a finished match, no lost match result. Consumers must be idempotent under at-least-once delivery. Local development must run without Kafka.

## Decision

Use **Spring Modulith's event publication registry** as the transactional outbox.

1. A module publishes a domain event with `ApplicationEventPublisher` inside its transaction. Modulith writes a row to the `event_publication` table **in the same transaction** for every registered listener.
2. In-process listeners are `@ApplicationModuleListener` (async, own transaction). A publication is marked complete only when its listener succeeds.
3. Events meant for other deployables (e.g. `realtime-app` → `worker-app`) are marked `@Externalized("<topic>::#{key}")` and sent to Kafka **only when** `chaupal.events.kafka.enabled=true` (`spring-modulith-events-kafka`). When disabled (local default), externalized events are delivered in-process only, which works because local runs use one all-roles process.
4. `worker-app` periodically resubmits publications left incomplete for longer than a threshold (crash between commit and delivery), and alerts when the backlog grows.
5. Every consumer is idempotent: it records processed event IDs (`processed_event(consumer, event_id)` unique) or applies naturally idempotent writes (ledger entries keyed by `source_ref`).
6. Event payloads are versioned records (`MatchFinishedV1`), carry `eventId`, `occurredAt`, `traceId`, and contain no PII.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| Hand-written outbox table + poller | Full control | Reinvents what Modulith provides; more code to test |
| **Modulith event publication registry + externalization** | Transactional; integrates with module boundaries; Kafka is a config switch; supported by the Spring team | Tied to Spring Modulith's schema and lifecycle |
| Debezium CDC | No polling; very scalable | Extra infrastructure (Kafka Connect) far beyond Year 1 needs |

## Consequences

- Kafka topics, keys and schemas are documented in `docs/api/asyncapi.yaml` alongside WebSocket messages.
- Completed publications are purged after 7 days by `worker-app`.

## New dependencies

- `spring-modulith-starter-jdbc` — JDBC-backed event publication registry.
- `spring-modulith-events-kafka` — externalization to Kafka when enabled.
