# Snakes & Ladders — normative rules (engine version 1)

Both engines (Java `com.chaupal.rules.snakes`, TypeScript `mobile/src/games/snakes/engine`) implement exactly this document. The fixtures in [fixtures/](fixtures/) are the executable form of it; when this text and a fixture disagree, fix one of them before changing an engine. Requirement: FR-05. Engine contract and RNG: [ADR-0007](../../docs/adr/0007-shared-rules-engine-and-rng.md), [../rng/RNG.md](../rng/RNG.md).

## 1. Board

- Squares are numbered `1..100`. Every player has one token. Position `0` means "not on the board yet"; `100` is the finish.
- A **ladder** `{from, to}` with `to > from` lifts a token that lands on `from` up to `to`.
- A **snake** `{from, to}` with `to < from` sends a token that lands on `from` (the head) down to `to` (the tail).

## 2. House rules (configuration)

Validated by [house-rules.schema.json](house-rules.schema.json). Presets in [presets.json](presets.json) (one per board).

| Key | Meaning |
|---|---|
| `players` | 2, 3 or 4 |
| `ladders` | List of `{from, to}`: `1 ≤ from ≤ 99`, `from < to ≤ 100` |
| `snakes` | List of `{from, to}`: `2 ≤ from ≤ 99`, `1 ≤ to < from` |
| `exactFinish` | `true`: a roll that would pass 100 does not move the token. `false`: such a roll stops on 100. |
| `extraTurnOnSix` | Rolling a six grants another roll |
| `endCondition` | `firstFinisher`: the game ends when the first player reaches 100. `allButOne`: it ends when only one player has not finished. |

**Cross-field rules:** at most 30 snakes and ladders together; no two of them start on the same square; no snake or ladder ends on a square where another one starts (no chains).

## 3. State

```json
{
  "config":    { "...house rules..." },
  "positions": [0, 0],
  "current":   0,
  "phase":     "roll",
  "finished":  [],
  "rng":       { "seed": "<64 hex chars>", "counter": 0 }
}
```

- `phase` is `roll` (the current player must roll) or `over`.
- `finished` lists players in the order they reached 100.

`initialState(config, seed)`: all positions `0`, `current = 0`, `phase = roll`, `finished = []`, `rng = {seed, counter: 0}`.

## 4. Moves and legality

The only move is `{"type": "roll"}`.

`legalMoves(state, player)`: `[]` if `phase = over` or `player ≠ current`; otherwise `[{"type": "roll"}]`.

`apply(state, move)` rejects any move not in `legalMoves(state, state.current)` and leaves the state unchanged.

## 5. Applying a roll

Let *p* = current player, `from = positions[p]`.

1. Draw `d = uniform(6) + 1` from the RNG. Emit `rolled {player: p, value: d}`.
2. Let `target = from + d`. If `target > 100`:
   - with `exactFinish`: emit `noMove {player: p}` and **end the turn** (§6), even on a six;
   - otherwise `target = 100`.
3. Emit `moved {player: p, from, to: target}`.
4. If a ladder starts on `target`: emit `climbed {player: p, from: target, to: ladder.to}` and set `target = ladder.to`.
   Else if a snake starts on `target`: emit `bitten {player: p, from: target, to: snake.to}` and set `target = snake.to`.
   Set `positions[p] = target`.
5. If `target = 100`: append *p* to `finished` and emit `playerFinished {player: p, place: len(finished)}`.
6. **Game over.** If (`endCondition = firstFinisher` and `len(finished) ≥ 1`) or (`endCondition = allButOne` and `len(finished) ≥ players − 1`): set `phase = over`, emit `gameOver {ranking}` and stop. `ranking` = `finished`, followed by the remaining players sorted by position descending, then player index ascending.
7. **Extra turn.** If `d = 6`, `extraTurnOnSix` holds and *p* is not finished, the same player rolls again (no event).
8. Otherwise **end the turn**.

## 6. Ending a turn

`current` = the next player after `current` (cyclic) who is not in `finished`. Emit `turnChanged {player: current}`.

## 7. Result

`isTerminal(state)` ⇔ `phase = over`. `result(state)` = `{ranking}` as in §5.6.

## 8. Event reference

| Event | Fields |
|---|---|
| `rolled` | `player`, `value` |
| `noMove` | `player` |
| `moved` | `player`, `from`, `to` |
| `climbed` | `player`, `from`, `to` |
| `bitten` | `player`, `from`, `to` |
| `playerFinished` | `player`, `place` |
| `turnChanged` | `player` |
| `gameOver` | `ranking` |

Events of one `apply` are emitted in the order the steps above produce them.
