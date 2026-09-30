# ADR-0005: Mobile state, persistence and networking

- Status: Accepted
- Date: 2026-10-01
- Requirements: NFR-Offline, NFR-Network, FR-08, build prompt §3 ("Redux Toolkit + RTK Query or Zustand + TanStack Query — choose")

## Context

The app must work fully offline for vs-computer and pass-and-play, queue progress for later sync, talk to a typed REST API generated from OpenAPI, and hold live match state from a WebSocket. It runs on 2 GB phones, so re-render cost and bundle size matter.

## Decision

- **Redux Toolkit + RTK Query** for app state and server cache.
  - API client generated from `docs/api/openapi.yaml` with `@rtk-query/codegen-openapi`, so endpoints, request and response types can't drift from the backend.
  - Live match state is a Redux slice fed by the WebSocket client (not RTK Query), with selectors memoised per board element to avoid re-rendering the whole board.
- **MMKV** (`react-native-mmkv`) for persistence: small key-value, synchronous, far faster than AsyncStorage on low-end devices. Persisted slices: settings, language, profile cache, offline match in progress, and the **sync queue**.
- **Sync queue:** offline results and progress are stored as idempotent commands (client-generated UUID idempotency key) and replayed when online; the server treats replays as no-ops. Offline results never grant server currency directly; the server revalidates (anti-cheat).
- **WebSocket client:** heartbeat every 10 s, reconnect with exponential backoff + jitter (0.5 s → 8 s cap), resume by last acknowledged `seq` (FR-08).
- The game engines are pure TypeScript and know nothing about Redux; slices call them.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| **Redux Toolkit + RTK Query** | Official OpenAPI codegen; one store for app + server cache; Redux DevTools; predictable middleware for the sync queue | More boilerplate than Zustand |
| Zustand + TanStack Query | Tiny, less ceremony | OpenAPI codegen needs a third-party generator; two libraries for state; offline mutation queue is extra work |

## Consequences

- Business logic lives in slices, thunks and pure engine code, so it's unit-testable without rendering (70 % coverage target).
- A generated client must be regenerated whenever the OpenAPI spec changes; CI fails if the generated file is stale.

## New dependencies

- `@reduxjs/toolkit`, `react-redux` — state and server cache.
- `@rtk-query/codegen-openapi` (dev) — typed client from OpenAPI.
- `react-native-mmkv` — fast synchronous persistence.
