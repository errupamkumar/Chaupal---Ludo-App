# ADR-0008: Realtime match ownership and message routing (preliminary)

- Status: Proposed — to be implemented and load-tested in M2 (follow-up F-05)

> **Current state (Milestone 1):** `realtime-app` runs as a **single node**. Matches live in that node's memory; every turn is snapshotted to Redis (seed + config + move log, enough to rebuild the match), but no node reads the snapshots yet. Running two or more realtime replicas is not supported until this ADR is implemented: joins and broadcasts would go to the wrong node, and a restart loses live matches.
- Date: 2026-10-01
- Requirements: FR-07, FR-08, NFR-Backend (50k concurrent, p95 < 150 ms), NFR-Network

## Context

`realtime-app` runs as several nodes behind a load balancer. Each live match needs exactly one authority that validates moves and rolls dice, but the players of a match may be connected to different nodes (they connect independently and reconnect after drops). If a node dies, its matches must continue from the latest state.

## Decision

1. **Ownership by lease.** The node that creates a match takes a Redis lease `match:{id}:owner` (`SET NX PX 15000`) and renews it every 5 s. Only the lease holder applies moves. Every accepted turn writes a snapshot `match:{id}:state` (state + `seq`) before broadcasting.
2. **Any-node connections.** A client connects to any node. That node:
   - forwards the player's intents to the owner over a Redis stream `match:{id}:in` (ordered, persisted briefly, consumer group per owner);
   - subscribes to the Redis pub/sub channel `match:{id}:out`, where the owner publishes accepted events with their `seq`, and fans them out to its local sockets.
3. **Failover.** When a lease expires, the next node that receives traffic for that match (or a sweeper in `worker-app`) takes the lease, loads the snapshot, and continues from its `seq`. Clients resume by sending their last seen `seq`; the node replays missing events from `match:{id}:events` (a capped Redis list), or the snapshot if too far behind.
4. **Graceful shutdown.** A draining node stops renewing leases after handing each match over: it writes a final snapshot, releases the lease, and closes sockets with a "reconnect" code so clients move to other nodes.
5. **Messages** use the v1 JSON envelope (`type`, `version`, `matchId`, `seq`, `traceId`, `payload`), documented in AsyncAPI; payload encoding is behind a codec interface so Protobuf can replace JSON later.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| Sticky routing (consistent-hash ingress on `matchId`) | Lowest latency: no Redis hop | Couples connection routing to ownership; rebalancing on scale-out moves live matches; lobby/presence still need cross-node messaging |
| **Any-node connections + Redis streams/pub-sub to the owner** | Nodes are interchangeable; failover is lease takeover; presence and friends' invites use the same bus | ~1–2 ms extra per hop; Redis becomes critical path (run as HA) |
| Actor cluster (Akka/Pekko) | Built-in sharding | Heavy new technology for the team |

## Consequences

- Rough load at 50k players: ~12.5k live matches, one move per ~3 s each → ~4k intents/s and ~4k broadcasts/s through Redis, well within one Redis primary; the design shards by `matchId` if needed.
- To confirm in M2: p95 latency under load at a scaled-down ratio, and failover time (lease expiry ≤ 15 s + snapshot load), which must stay inside the 60 s rejoin window (FR-08).
