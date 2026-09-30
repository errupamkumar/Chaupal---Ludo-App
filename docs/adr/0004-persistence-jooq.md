# ADR-0004: Persistence with jOOQ over Flyway-managed PostgreSQL

- Status: Accepted
- Date: 2026-10-01
- Requirements: FR-09/10/16 (economy), FR-14 (leaderboards), NFR-Backend, build prompt §3 ("jOOQ or Spring Data JPA — choose and justify")

## Context

The heaviest data paths are an append-only double-entry ledger (balanced inserts, balance projections, idempotency keys), match records (seed + move log), outbox rows, and reporting queries (leaderboards, cohorts). Correctness and predictable SQL matter more than object graphs. The checklist bans N+1 queries and requires an index for every query path.

## Decision

Use **jOOQ** (managed by the Spring Boot BOM, open-source edition) on JDBC, with **Flyway** migrations as the schema source of truth.

- Code generation: migrations are applied to a throwaway PostgreSQL 16 container during the build and jOOQ generates typed classes from it (`dev.monosoul.jooq-docker` Gradle plugin, added in M1 with the first table). Generated code is not committed.
- Each module owns a PostgreSQL **schema** named after it (`identity`, `economy`, …) and its migrations; cross-module reads go through the owning module's Java API, never another module's tables.
- Migrations follow expand/contract so every release is zero-downtime.
- Optimistic locking uses explicit `version` columns; idempotency uses unique constraints on `(scope, idempotency_key)`.
- A least-privilege DB role per app (`api`, `realtime`, `worker`) is created by migration; the migration role is separate.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| Spring Data JPA / Hibernate | Familiar; quick CRUD | Lazy loading and dirty checking hide queries (N+1 risk); awkward for append-only ledger and window-function queries; entity state is a poor fit for event-sourced ledgers |
| **jOOQ** | SQL is explicit and type-checked against the real schema; full PostgreSQL feature set (`ON CONFLICT`, CTEs, window functions, `SKIP LOCKED`); no hidden queries | Build needs Docker for code generation; team must know SQL |
| Spring JDBC `JdbcClient` only | No extra tooling | No compile-time checking of column names and types |

## Consequences

- CI and local builds need Docker (already required by Testcontainers).
- Every query is visible in code review, which makes the index-per-query-path rule checkable.

## New dependencies

- `org.springframework.boot:spring-boot-starter-jooq` (BOM-managed jOOQ 3.21) — typed SQL.
- `dev.monosoul.jooq-docker` Gradle plugin 9.x — generates jOOQ classes from Flyway migrations in a container.
