# Contributing to Chaupal

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/) and reference requirement IDs from [docs/BRD.md](docs/BRD.md) where they apply:

```
feat(rules): add Ludo capture and safe-square rules [FR-03]
fix(realtime): reject out-of-order move messages [FR-07, NFR-Security]
chore(build): add Spotless and Checkstyle conventions
```

Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`.
Scopes: a backend module (`identity`, `rules`, `economy`, …), an app (`api-app`, `realtime-app`, `worker-app`), `mobile`, `rules-spec`, `infra`, `docs`.

## Requirement IDs

| Prefix | Meaning |
|---|---|
| `FR-01` … `FR-23` | Functional requirements (BRD §4) |
| `NFR-<Area>` | Non-functional areas (BRD §5): `NFR-Size`, `NFR-Performance`, `NFR-Network`, `NFR-Offline`, `NFR-Reliability`, `NFR-Backend`, `NFR-Security`, `NFR-Privacy`, `NFR-Accessibility`, `NFR-Devices` |
| `CR-1` … `CR-8` | Compliance rules (build prompt §2) |

Tag tests with the IDs they prove: JUnit `@Tag("FR-07")`, Jest `describe('FR-07 …')`. Keep [docs/TRACEABILITY.md](docs/TRACEABILITY.md) current.

## Ground rules

- Never skip, delete or weaken failing tests to go green, and never disable lint rules to pass CI.
- No secrets in the repository; use environment variables and `.env.example`.
- Every TODO references a tracked issue.
- Hard-to-reverse decisions get an ADR in [docs/adr/](docs/adr/).
