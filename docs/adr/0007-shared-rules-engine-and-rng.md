# ADR-0007: Shared deterministic rules engines and random number generation

- Status: Accepted
- Date: 2026-10-01
- Requirements: FR-03/04/05/06/07/15, CR-8 (server-authoritative outcomes), NFR-Security (anti-cheat), build prompt §3 "Shared rules engine"

## Context

Game rules run on the server (Java, authoritative online play) and on the device (TypeScript, offline play and instant feedback). The two must behave identically, every match must be replayable from its seed and move log, and online dice must be unpredictable to players.

## Decision

### Engine contract (both languages)

Each game is a pure, deterministic state machine:

```
initialState(config, seed) -> State
legalMoves(state, player)  -> Move[]
apply(state, move)         -> { state: State, events: Event[] }
isTerminal(state)          -> boolean
result(state)              -> Result
```

- No I/O, clocks or global randomness inside an engine. Randomness is drawn from an RNG whose position is part of `State`, so `apply` stays pure.
- Chance steps (dice, cowries, shuffles) are explicit moves by the pseudo-player `system` (e.g. `{type: "roll"}`), so a move log alone reproduces a match.
- House rules are a config object validated by `rules-spec/<game>/house-rules.schema.json`; engines branch on config values, never on game-mode flags scattered in the app.
- Java: each game is a separate Gradle module implementing `GameRules` and registered through `java.util.ServiceLoader`, so adding a game edits no existing module. TypeScript: each game is a folder under `mobile/src/games/<game>` exporting the same contract, discovered through a registry map built at bundle time.

### Conformance suite

- `rules-spec/<game>/fixtures/*.json`: `config`, `seed`, `moves`, and the expected `events` and state snapshots after selected steps.
- Java and TypeScript each run every fixture in CI; 100 % must pass.
- Differential test: a TypeScript property test generates random legal games, writes them as fixtures, and the Java runner replays them.

### RNG: HMAC-SHA256 in counter mode

- Seed: 32 random bytes from the server's `SecureRandom`, hex-encoded.
- Block *i* = `HMAC-SHA256(key = seed, message = uint64-big-endian(i))`, *i* = 0, 1, 2, …; each block yields eight big-endian unsigned 32-bit words, consumed in order.
- Uniform integer in `[0, n)`: rejection sampling — draw word `w`, reject while `w >= 2^32 - (2^32 mod n)`, return `w mod n`.
- Shuffles: Fisher–Yates from the last index down, using the uniform integer above.
- Test vectors live in `rules-spec/rng/vectors.json`; both implementations must reproduce them.
- Online: the seed stays on the server until the match ends, so players cannot predict rolls (HMAC output is unpredictable without the key). After the match, the seed is stored with the move log for replay and audit.
- Offline: the device generates the seed; no fairness guarantee is needed and no server reward trusts offline results without revalidation.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| xoshiro128\*\* / PCG32 seeded PRNG | Fast; simple in both languages | Not cryptographically secure: state can be recovered from observed outputs, so a cheat could predict online rolls |
| Online rolls from `SecureRandom`, recorded in the log | Unpredictable | Replay depends on recorded values, not the seed; two code paths |
| **HMAC-SHA256 counter mode** | Deterministic from the seed (one code path for replay, fixtures, online and offline); unpredictable without the seed; standard primitives in both languages | Slower than a PRNG, irrelevant at a few draws per turn |

## Consequences

- TypeScript needs HMAC-SHA256 without WebCrypto (Hermes): use `@noble/hashes` (audited, dependency-free, ~10 KB).
- Engines must never call `Math.random`, `java.util.Random` or `SecureRandom` directly; an ArchUnit rule and an ESLint rule enforce this.

## New dependencies

- `@noble/hashes` — HMAC-SHA256 for the TypeScript RNG (Java uses `javax.crypto`).
- `fast-check` (dev) — property-based tests for TypeScript engines.
