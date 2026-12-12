# Ludo — normative rules (engine version 2)

Both engines (Java `com.chaupal.rules.ludo`, TypeScript `mobile/src/games/ludo/engine`) implement exactly this document. The fixtures in [fixtures/](fixtures/) are the executable form of it; when this text and a fixture disagree, fix one of them before changing an engine. Requirement: FR-03. Engine contract and RNG: [ADR-0007](../../docs/adr/0007-shared-rules-engine-and-rng.md), [../rng/RNG.md](../rng/RNG.md).

## 1. Board and coordinates

- Four seats, clockwise: `0` red, `1` green, `2` yellow, `3` blue.
- The shared main track has 52 squares, numbered globally `0..51`. Seat *s* enters the track at global square `13·s`.
- A token's position is **relative to its own seat**:

| Position | Meaning |
|---|---|
| `-1` | In the yard (not yet entered) |
| `0..50` | On the main track; global square = `(13·seat + position) mod 52` |
| `51..55` | In the seat's own home column (cannot be captured, not shared) |
| `56` | Home (finished) |

- Seats by player count: 2 players → seats `[0, 2]`; 3 → `[0, 1, 2]`; 4 → `[0, 1, 2, 3]`. Player *p* (`0..n-1`) plays seat `seats[p]`. Turn order is player order.

## 2. House rules (configuration)

Validated by [house-rules.schema.json](house-rules.schema.json). Presets in [presets.json](presets.json).

| Key | Meaning |
|---|---|
| `players` | 2, 3 or 4 |
| `tokensPerPlayer` | 1–4 (Quick = 2, Classic = 4) |
| `entryRolls` | Dice values that let a token leave the yard. Desi default `[6]` ("no entry without six"). |
| `extraTurnOnSix` | Rolling a six grants another roll after moving |
| `forfeitAfterConsecutiveSixes` | The N-th consecutive six in one turn forfeits the turn (no move). `0` disables. Default `3`. |
| `extraTurnOnCapture` | Capturing grants another roll |
| `extraTurnOnHome` | Bringing a token home grants another roll |
| `safeSquares` | Global main-track squares where no capture happens. Default: the four start squares and four star squares `[0, 8, 13, 21, 26, 34, 39, 47]` |
| `endCondition` | `firstFinisher`: the game ends when the first player brings all tokens home. `allButOne`: it ends when only one player has tokens left. Ignored when `teams` is on (§6.5). |
| `teams` | 2 vs 2 "Team Up": players `0` and `2` play against players `1` and `3` (partners sit opposite). Needs `players = 4`. |

**Cross-field rules:**
- If `forfeitAfterConsecutiveSixes = 1` (every six forfeits), `entryRolls` must contain a value other than 6; otherwise no token could ever leave the yard and the game would never end.
- If `teams` is true, `players` must be 4.

**Teams.** With `teams` on, the *partner* of player *p* is `(p + 2) mod 4`; players `{0, 2}` form team `0` and `{1, 3}` team `1`.

## 3. State

```json
{
  "config":     { "...house rules..." },
  "seats":      [0, 2],
  "tokens":     [[-1, -1, -1, -1], [-1, -1, -1, -1]],
  "current":    0,
  "phase":      "roll",
  "dice":       null,
  "sixesInRow": 0,
  "finished":   [],
  "rng":        { "seed": "<64 hex chars>", "counter": 0 }
}
```

- `phase` is `roll` (current player must roll), `move` (current player must pick a token for `dice`) or `over`.
- `finished` lists players in the order they brought all tokens home.
- `rng.counter` is the number of 32-bit words drawn so far (see RNG.md).

`initialState(config, seed)`: all tokens `-1`, `current = 0`, `phase = roll`, `dice = null`, `sixesInRow = 0`, `finished = []`, `rng = {seed, counter: 0}`.

## 4. Moves and legality

Moves are `{"type": "roll"}` and `{"type": "move", "token": i}`.

`legalMoves(state, player)`:
- `[]` if `phase = over` or `player ≠ current`.
- `phase = roll` → `[{"type": "roll"}]`.
- `phase = move` → one `move` per **movable** token of `player`, in ascending token order.

A token at position *pos* is movable with dice value *d* when:
- `pos = -1` and *d* ∈ `entryRolls`; or
- `0 ≤ pos ≤ 55` and `pos + d ≤ 56` (an exact roll is needed to reach home).

`apply(state, move)` rejects any move not in `legalMoves(state, state.current)` and leaves the state unchanged.

## 5. Applying a roll

1. Draw `d = uniform(6) + 1` from the RNG. Emit `rolled {player, value: d}`.
2. If `d = 6`, `sixesInRow += 1`; otherwise `sixesInRow = 0`.
3. If `d = 6` and `forfeitAfterConsecutiveSixes > 0` and `sixesInRow ≥ forfeitAfterConsecutiveSixes`: emit `forfeited {player}` and **end the turn** (§7).
4. Else if the player has no movable token for `d`: emit `noMove {player}` and **end the turn**.
5. Else set `phase = move`, `dice = d`.

## 6. Applying a token move

Let *p* = current player, *t* = token, *d* = dice, `from = tokens[p][t]`.

1. `to = 0` if `from = -1`, else `from + d`. Set `tokens[p][t] = to`.
   Emit `entered {player: p, token: t}` if `from = -1`, else `moved {player: p, token: t, from, to}`.
2. **Capture.** If `to ≤ 50`, let *g* = global square of `to`. If *g* is not in `safeSquares`, every token *u* of every other player *q* with `0 ≤ pos ≤ 50` on global square *g* goes back to `-1`; emit `captured {player: q, token: u, by: p}` for each, in ascending (*q*, *u*) order. With `teams` on, the partner's tokens are never captured (partners share squares).
3. **Home.** If `to = 56`, emit `reachedHome {player: p, token: t}`.
4. **Player finished.** If all of *p*'s tokens are at 56, append *p* to `finished` and emit `playerFinished {player: p, place: len(finished)}`.
5. **Game over.** If (`endCondition = firstFinisher` and `len(finished) ≥ 1`) or (`endCondition = allButOne` and `len(finished) ≥ players − 1`): set `phase = over`, `dice = null`, emit `gameOver {ranking}` and stop. `ranking` = `finished`, followed by the remaining players sorted by **progress** descending, then player index ascending. Progress = Σ over tokens of `(pos + 1)` (yard = 0, home = 57).

   With `teams` on, `endCondition` is not used: the game is over as soon as **both** players of one team are in `finished` (that team wins). `ranking` = the winning team's two players in finishing order, followed by the other two players ranked as above (finished first, then by progress, then index).
6. **Extra turn.** If *p* is not finished and any of these hold, set `phase = roll`, `dice = null` (same player rolls again, `sixesInRow` kept):
   `d = 6 and extraTurnOnSix`, or `a capture happened and extraTurnOnCapture`, or `to = 56 and extraTurnOnHome`.
7. Otherwise **end the turn**.

## 7. Ending a turn

Set `sixesInRow = 0`, `dice = null`, `phase = roll`, `current` = the next player after `current` (cyclic) who is not in `finished`. Emit `turnChanged {player: current}`.

## 8. Result

`isTerminal(state)` ⇔ `phase = over`. `result(state)` = `{ranking}` as in §6.5.

## 9. Event reference

| Event | Fields |
|---|---|
| `rolled` | `player`, `value` |
| `forfeited` | `player` |
| `noMove` | `player` |
| `entered` | `player`, `token` |
| `moved` | `player`, `token`, `from`, `to` |
| `captured` | `player` (victim), `token`, `by` |
| `reachedHome` | `player`, `token` |
| `playerFinished` | `player`, `place` |
| `turnChanged` | `player` |
| `gameOver` | `ranking` |

Events of one `apply` are emitted in the order the steps above produce them.

## 10. Not in version 1 (tracked for later milestones)

Blocks (two own tokens forming a wall) and "capture before entering home" are separate house rules to be added with their own fixtures. In team mode a finished player's turns are skipped (they do not roll for their partner).

**Confirmed for release 1.0 (2026-12-12, owner delegated the choice):**
- No blocks: two tokens of one colour on an unsafe square are both captured by an opponent landing there, and any token may pass them.
- Three sixes: the third consecutive six is forfeited (no move, turn passes); moves made with the first two sixes stand (§5.3, fixture `ludo-003`).
- Capture before home: off — a token may enter its home column without having captured.
