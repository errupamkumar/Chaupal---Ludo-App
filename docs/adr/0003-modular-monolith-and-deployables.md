# ADR-0003: Modular monolith deployed as three apps

- Status: Accepted
- Date: 2026-10-01
- Requirements: NFR-Backend (50k concurrent, p95 < 150 ms), build prompt §3–4

## Context

Chaupal has about 17 bounded contexts but a small team (8–12 people, BRD). Load is uneven: WebSocket match traffic scales with concurrent players, REST traffic with sessions, and background work with events. Microservices would add network hops, distributed transactions and deployment overhead the team cannot afford; a single deployable could not scale match servers independently.

## Decision

1. **One codebase, one Gradle module per bounded context** under `backend/modules/<context>`, all in package `com.chaupal.<context>`. Spring Modulith verifies boundaries (`ApplicationModules.verify()` in `verification/architecture-tests`): no cycles, and other modules may use only a module's root package or explicitly named interfaces.
2. **Three deployables** under `backend/apps`: `api-app`, `realtime-app`, `worker-app`. Each is a thin Spring Boot app whose main class sits in the root package `com.chaupal`, so it scans every module on its classpath.
3. **Deployment roles.** A module owns its adapters (REST controllers, WebSocket handlers, schedulers) and marks them `@ConditionalOnDeploymentRole(API | REALTIME | WORKER)` from the `platform` module. Each app sets `chaupal.roles`. A process may play several roles (e.g. `api,realtime,worker` for local all-in-one runs and tests); an unknown role fails startup.
4. **`platform` is the shared kernel** (Modulith OPEN module): roles, time, cross-cutting defaults and test fixtures. ArchUnit forbids it from depending on any context.
5. Apps share defaults through `chaupal-common.yml` (in `platform`) and add only their name, role and ports.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| Microservices per context | Independent deploys | Network hops, distributed data, ops cost far beyond team size |
| Single deployable | Simplest | Match servers can't scale apart from REST; a WebSocket surge affects the shop |
| **Modular monolith, 3 deployables, role switches** | Module boundaries enforced; independent scaling; one build; local all-in-one mode | Every app carries all module code on its classpath; role annotations must be applied consistently (reviewed; ArchUnit rule added once adapters exist) |
| Separate Gradle sub-artifacts per adapter (e.g. `identity-web`) | No runtime switches | Doubles the module count; harder navigation |

## Consequences

- Contexts can later be split into services along module lines if one needs a different release cadence.
- Local development runs one process with all roles, or the three apps separately via docker-compose.
- Rule to add once adapters exist (M1): every `@RestController` must carry `@ConditionalOnDeploymentRole(API)`, every WebSocket handler `REALTIME`, every `@Scheduled` bean `WORKER`.
