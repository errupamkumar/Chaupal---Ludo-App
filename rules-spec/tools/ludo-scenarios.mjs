// Source of the Ludo conformance fixtures. Expected events and states are written by hand from
// rules-spec/ludo/RULES.md; this script only finds a seed producing each scenario's dice and
// writes rules-spec/ludo/fixtures/<id>.json.   Run:  node rules-spec/tools/ludo-scenarios.mjs
//
// Coordinates reminder (2 players → seats [0, 2]; 3 → [0, 1, 2]):
//   global = (13·seat + pos) mod 52, so for seat 2 a global square g is pos (g − 26) mod 52.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dice } from './rng.mjs';

const roll = { type: 'roll' };
const move = token => ({ type: 'move', token });
const rolled = (player, value) => ({ type: 'rolled', player, value });
const noMove = player => ({ type: 'noMove', player });
const forfeited = player => ({ type: 'forfeited', player });
const entered = (player, token) => ({ type: 'entered', player, token });
const moved = (player, token, from, to) => ({ type: 'moved', player, token, from, to });
const captured = (player, token, by) => ({ type: 'captured', player, token, by });
const reachedHome = (player, token) => ({ type: 'reachedHome', player, token });
const playerFinished = (player, place) => ({ type: 'playerFinished', player, place });
const turnChanged = player => ({ type: 'turnChanged', player });
const gameOver = ranking => ({ type: 'gameOver', ranking });

const scenarios = [
  {
    id: 'ludo-001-entry-requires-six',
    description: 'With entryRolls [6], a 3 leaves every token in the yard: no move, turn passes.',
    preset: 'quick',
    dice: [3],
    steps: [
      { legal: { player: 0, moves: [roll] } },
      { legal: { player: 1, moves: [] } },
      { move: roll, events: [rolled(0, 3), noMove(0), turnChanged(1)] },
    ],
    expect: { tokens: [[-1, -1], [-1, -1]], current: 1, phase: 'roll', dice: null, sixesInRow: 0 },
  },
  {
    id: 'ludo-002-six-enters-and-grants-extra-roll',
    description: 'A six lets a token enter at position 0 and the same player rolls again.',
    preset: 'quick',
    dice: [6],
    steps: [
      { move: roll, events: [rolled(0, 6)] },
      { legal: { player: 0, moves: [move(0), move(1)] } },
      { move: move(0), events: [entered(0, 0)] },
    ],
    expect: { tokens: [[0, -1], [-1, -1]], current: 0, phase: 'roll', dice: null, sixesInRow: 1 },
  },
  {
    id: 'ludo-003-third-six-forfeits-turn',
    description: 'The third consecutive six forfeits the turn before any move.',
    preset: 'quick',
    dice: [6, 6, 6],
    setup: { tokens: [[5, -1], [-1, -1]] },
    steps: [
      { move: roll, events: [rolled(0, 6)] },
      { move: move(0), events: [moved(0, 0, 5, 11)] },
      { move: roll, events: [rolled(0, 6)] },
      { move: move(0), events: [moved(0, 0, 11, 17)] },
      { move: roll, events: [rolled(0, 6), forfeited(0), turnChanged(1)] },
    ],
    expect: { tokens: [[17, -1], [-1, -1]], current: 1, phase: 'roll', sixesInRow: 0 },
  },
  {
    id: 'ludo-004-capture-and-extra-roll',
    description: 'Landing on an opponent on an unsafe square sends it to the yard and grants a roll.',
    preset: 'quick',
    dice: [3],
    setup: { tokens: [[2, -1], [31, -1]] }, // seat 2 pos 31 = global 5
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { legal: { player: 0, moves: [move(0)] } },
      { move: move(0), events: [moved(0, 0, 2, 5), captured(1, 0, 0)] },
    ],
    expect: { tokens: [[5, -1], [-1, -1]], current: 0, phase: 'roll', dice: null },
  },
  {
    id: 'ludo-005-no-capture-on-safe-square',
    description: 'Opponents share a safe (star) square without capture; a 3 gives no extra roll.',
    preset: 'quick',
    dice: [3],
    setup: { tokens: [[5, -1], [34, -1]] }, // seat 2 pos 34 = global 8 (star)
    steps: [{ move: roll, events: [rolled(0, 3)] }, { move: move(0), events: [moved(0, 0, 5, 8), turnChanged(1)] }],
    expect: { tokens: [[8, -1], [34, -1]], current: 1, phase: 'roll' },
  },
  {
    id: 'ludo-006-capture-two-tokens-of-one-player',
    description: 'All opponent tokens on the landing square are captured, in token order.',
    preset: 'quick',
    dice: [3],
    setup: { tokens: [[2, -1], [31, 31]] },
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { move: move(0), events: [moved(0, 0, 2, 5), captured(1, 0, 0), captured(1, 1, 0)] },
    ],
    expect: { tokens: [[5, -1], [-1, -1]], current: 0, phase: 'roll' },
  },
  {
    id: 'ludo-007-capture-tokens-of-two-players',
    description: 'Three players: tokens of two opponents on one square are captured in (player, token) order.',
    preset: 'quick',
    overrides: { players: 3 },
    dice: [3],
    setup: { tokens: [[2, -1], [44, -1], [31, -1]] }, // seat 1 pos 44 = global 5; seat 2 pos 31 = global 5
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { move: move(0), events: [moved(0, 0, 2, 5), captured(1, 0, 0), captured(2, 0, 0)] },
    ],
    expect: { tokens: [[5, -1], [-1, -1], [-1, -1]], current: 0, phase: 'roll' },
  },
  {
    id: 'ludo-008-exact-roll-needed-for-home',
    description: 'A token at 53 cannot move 4; a home token never moves; no move passes the turn.',
    preset: 'quick',
    dice: [4],
    setup: { tokens: [[53, 56], [-1, -1]] },
    steps: [{ move: roll, events: [rolled(0, 4), noMove(0), turnChanged(1)] }],
    expect: { tokens: [[53, 56], [-1, -1]], current: 1, phase: 'roll' },
  },
  {
    id: 'ludo-009-reaching-home-grants-extra-roll',
    description: 'Bringing a token home grants another roll while other tokens remain.',
    preset: 'quick',
    dice: [3],
    setup: { tokens: [[53, -1], [-1, -1]] },
    steps: [{ move: roll, events: [rolled(0, 3)] }, { move: move(0), events: [moved(0, 0, 53, 56), reachedHome(0, 0)] }],
    expect: { tokens: [[56, -1], [-1, -1]], current: 0, phase: 'roll' },
  },
  {
    id: 'ludo-010-first-finisher-wins',
    description: 'With endCondition firstFinisher the game ends when the first player is all home.',
    preset: 'quick',
    dice: [3],
    setup: { tokens: [[53, 56], [10, -1]] },
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { move: move(0), events: [moved(0, 0, 53, 56), reachedHome(0, 0), playerFinished(0, 1), gameOver([0, 1])] },
      { legal: { player: 0, moves: [] } },
      { legal: { player: 1, moves: [] } },
      { move: roll, illegal: true },
    ],
    expect: { tokens: [[56, 56], [10, -1]], phase: 'over', dice: null, finished: [0] },
  },
  {
    id: 'ludo-011-all-but-one-skips-finished-players',
    description: 'With allButOne, play continues after the first finisher and turns skip finished players.',
    preset: 'quick',
    overrides: { players: 3, tokensPerPlayer: 1, endCondition: 'allButOne' },
    dice: [3, 2, 1],
    setup: { tokens: [[53], [10], [20]] },
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { move: move(0), events: [moved(0, 0, 53, 56), reachedHome(0, 0), playerFinished(0, 1), turnChanged(1)] },
      { move: roll, events: [rolled(1, 2)] },
      { move: move(0), events: [moved(1, 0, 10, 12), turnChanged(2)] },
      { move: roll, events: [rolled(2, 1)] },
      { move: move(0), events: [moved(2, 0, 20, 21), turnChanged(1)] },
    ],
    expect: { tokens: [[56], [12], [21]], current: 1, phase: 'roll', finished: [0] },
  },
  {
    id: 'ludo-012-all-but-one-game-over',
    description: 'With allButOne the game ends when the second-to-last player finishes.',
    preset: 'quick',
    overrides: { players: 3, tokensPerPlayer: 1, endCondition: 'allButOne' },
    dice: [3],
    setup: { tokens: [[56], [53], [30]], current: 1, finished: [0] },
    steps: [
      { move: roll, events: [rolled(1, 3)] },
      { move: move(0), events: [moved(1, 0, 53, 56), reachedHome(1, 0), playerFinished(1, 2), gameOver([0, 1, 2])] },
    ],
    expect: { tokens: [[56], [56], [30]], phase: 'over', finished: [0, 1] },
  },
  {
    id: 'ludo-013-ranking-by-progress-then-index',
    description: 'Unfinished players are ranked by progress (pos + 1 per token), ties by player index.',
    preset: 'quick',
    overrides: { players: 4 },
    dice: [3],
    // progress: p1 11+21 = 32, p2 32+0 = 32, p3 6+41 = 47
    setup: { tokens: [[53, 56], [10, 20], [31, -1], [5, 40]] },
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { move: move(0), events: [moved(0, 0, 53, 56), reachedHome(0, 0), playerFinished(0, 1), gameOver([0, 3, 1, 2])] },
    ],
    expect: { phase: 'over', finished: [0] },
  },
  {
    id: 'ludo-014-configured-entry-roll',
    description: 'With entryRolls [1, 6] a 1 also enters a token; a 1 gives no extra roll.',
    preset: 'quick',
    overrides: { entryRolls: [1, 6] },
    dice: [1],
    steps: [
      { move: roll, events: [rolled(0, 1)] },
      { legal: { player: 0, moves: [move(0), move(1)] } },
      { move: move(1), events: [entered(0, 1), turnChanged(1)] },
    ],
    expect: { tokens: [[-1, 0], [-1, -1]], current: 1 },
  },
  {
    id: 'ludo-015-entry-captures-on-unsafe-start',
    description: 'If start squares are not safe, entering captures an opponent standing there.',
    preset: 'quick',
    overrides: { safeSquares: [] },
    dice: [6],
    setup: { tokens: [[-1, -1], [26, -1]] }, // seat 2 pos 26 = global 0
    steps: [{ move: roll, events: [rolled(0, 6)] }, { move: move(0), events: [entered(0, 0), captured(1, 0, 0)] }],
    expect: { tokens: [[0, -1], [-1, -1]], current: 0, phase: 'roll' },
  },
  {
    id: 'ludo-016-home-column-is-not-shared',
    description: 'Positions 51..55 are in the home column: no capture even if the global formula would match.',
    preset: 'quick',
    dice: [5],
    setup: { tokens: [[48, -1], [27, -1]] }, // (0 + 53) mod 52 = 1 = seat 2 pos 27, must NOT capture
    steps: [{ move: roll, events: [rolled(0, 5)] }, { move: move(0), events: [moved(0, 0, 48, 53), turnChanged(1)] }],
    expect: { tokens: [[53, -1], [27, -1]], current: 1 },
  },
  {
    id: 'ludo-017-illegal-moves-are-rejected',
    description: 'Moves outside legalMoves are rejected and change nothing.',
    preset: 'quick',
    dice: [6],
    steps: [
      { move: move(0), illegal: true },
      { move: roll, events: [rolled(0, 6)] },
      { move: roll, illegal: true },
      { move: move(5), illegal: true },
      { move: { type: 'jump' }, illegal: true },
      { move: move(0), events: [entered(0, 0)] },
    ],
    expect: { tokens: [[0, -1], [-1, -1]], current: 0, phase: 'roll' },
  },
  {
    id: 'ludo-018-no-extra-roll-on-six-when-disabled',
    description: 'With extraTurnOnSix false a six enters a token and the turn passes.',
    preset: 'quick',
    overrides: { extraTurnOnSix: false },
    dice: [6],
    steps: [{ move: roll, events: [rolled(0, 6)] }, { move: move(0), events: [entered(0, 0), turnChanged(1)] }],
    expect: { tokens: [[0, -1], [-1, -1]], current: 1, sixesInRow: 0 },
  },
  {
    id: 'ludo-019-no-forfeit-when-disabled',
    description: 'With forfeitAfterConsecutiveSixes 0, a third six is played normally.',
    preset: 'quick',
    overrides: { forfeitAfterConsecutiveSixes: 0 },
    dice: [6, 6, 6],
    setup: { tokens: [[10, -1], [-1, -1]] },
    steps: [
      { move: roll, events: [rolled(0, 6)] },
      { move: move(0), events: [moved(0, 0, 10, 16)] },
      { move: roll, events: [rolled(0, 6)] },
      { move: move(0), events: [moved(0, 0, 16, 22)] },
      { move: roll, events: [rolled(0, 6)] },
      { move: move(0), events: [moved(0, 0, 22, 28)] },
    ],
    expect: { tokens: [[28, -1], [-1, -1]], current: 0, phase: 'roll', sixesInRow: 3 },
  },
  {
    id: 'ludo-020-sixes-counter-resets',
    description: 'A non-six resets the consecutive-six counter.',
    preset: 'quick',
    dice: [6, 2],
    setup: { tokens: [[10, -1], [-1, -1]] },
    steps: [
      { move: roll, events: [rolled(0, 6)] },
      { move: move(0), events: [moved(0, 0, 10, 16)] },
      { move: roll, events: [rolled(0, 2)] },
      { move: move(0), events: [moved(0, 0, 16, 18), turnChanged(1)] },
    ],
    expect: { tokens: [[18, -1], [-1, -1]], current: 1, sixesInRow: 0 },
  },
  {
    id: 'ludo-021-no-extra-roll-on-capture-when-disabled',
    description: 'With extraTurnOnCapture false a capture with a 3 ends the turn.',
    preset: 'quick',
    overrides: { extraTurnOnCapture: false },
    dice: [3],
    setup: { tokens: [[2, -1], [31, -1]] },
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { move: move(0), events: [moved(0, 0, 2, 5), captured(1, 0, 0), turnChanged(1)] },
    ],
    expect: { tokens: [[5, -1], [-1, -1]], current: 1 },
  },
  {
    id: 'ludo-022-four-player-turn-order',
    description: 'Classic: four players, seats 0..3, turns cycle 0→1→2→3→0.',
    preset: 'classic',
    dice: [2, 3, 4, 5],
    steps: [
      { move: roll, events: [rolled(0, 2), noMove(0), turnChanged(1)] },
      { move: roll, events: [rolled(1, 3), noMove(1), turnChanged(2)] },
      { move: roll, events: [rolled(2, 4), noMove(2), turnChanged(3)] },
      { move: roll, events: [rolled(3, 5), noMove(3), turnChanged(0)] },
    ],
    expect: {
      tokens: [[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]],
      current: 0,
      phase: 'roll',
    },
  },
  {
    id: 'ludo-023-choice-between-tokens',
    description: 'Every movable token is offered; the chosen one moves.',
    preset: 'quick',
    dice: [3],
    setup: { tokens: [[10, 20], [-1, -1]] },
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { legal: { player: 0, moves: [move(0), move(1)] } },
      { legal: { player: 1, moves: [] } },
      { move: move(1), events: [moved(0, 1, 20, 23), turnChanged(1)] },
    ],
    expect: { tokens: [[10, 23], [-1, -1]], current: 1 },
  },
  {
    id: 'ludo-024-one-step-to-home',
    description: 'A token at 55 reaches home with a 1 and the player rolls again.',
    preset: 'quick',
    dice: [1],
    setup: { tokens: [[55, -1], [-1, -1]] },
    steps: [{ move: roll, events: [rolled(0, 1)] }, { move: move(0), events: [moved(0, 0, 55, 56), reachedHome(0, 0)] }],
    expect: { tokens: [[56, -1], [-1, -1]], current: 0, phase: 'roll' },
  },
  {
    id: 'ludo-025-six-with-no-movable-token',
    description: 'A six that no token can use passes the turn and resets the six counter.',
    preset: 'quick',
    dice: [6],
    setup: { tokens: [[52, 56], [-1, -1]] },
    steps: [{ move: roll, events: [rolled(0, 6), noMove(0), turnChanged(1)] }],
    expect: { tokens: [[52, 56], [-1, -1]], current: 1, sixesInRow: 0 },
  },
  {
    id: 'ludo-026-wrap-around-global-squares',
    description: 'Seat 2 crosses global square 51 → 0; capture uses the wrapped global square.',
    preset: 'quick',
    dice: [5],
    // p1 (seat 2) at pos 24 = global 50; moving 5 → pos 29 = global 3. p0 at pos 3 = global 3.
    setup: { tokens: [[3, -1], [24, -1]], current: 1 },
    steps: [
      { move: roll, events: [rolled(1, 5)] },
      { move: move(0), events: [moved(1, 0, 24, 29), captured(0, 0, 1)] },
    ],
    expect: { tokens: [[-1, -1], [29, -1]], current: 1, phase: 'roll' },
  },
  // Team Up (teams: true, 4 players, seats [0,1,2,3]); partners are players 0+2 and 1+3.
  {
    id: 'ludo-027-team-partner-is-not-captured',
    description: 'Teams: landing on a square with a partner and an opponent captures only the opponent.',
    preset: 'team',
    dice: [3],
    // global 5: p1 (seat 1) pos 44, p2 (seat 2, partner of p0) pos 31.
    setup: { tokens: [[2, -1, -1, -1], [44, -1, -1, -1], [31, -1, -1, -1], [-1, -1, -1, -1]] },
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { move: move(0), events: [moved(0, 0, 2, 5), captured(1, 0, 0)] },
    ],
    expect: {
      tokens: [[5, -1, -1, -1], [-1, -1, -1, -1], [31, -1, -1, -1], [-1, -1, -1, -1]],
      current: 0,
      phase: 'roll',
    },
  },
  {
    id: 'ludo-028-team-partners-share-a-square',
    description: 'Teams: landing on a partner alone captures nothing and grants no extra roll.',
    preset: 'team',
    dice: [3],
    setup: { tokens: [[2, -1, -1, -1], [-1, -1, -1, -1], [31, -1, -1, -1], [-1, -1, -1, -1]] },
    steps: [
      { move: roll, events: [rolled(0, 3)] },
      { move: move(0), events: [moved(0, 0, 2, 5), turnChanged(1)] },
    ],
    expect: {
      tokens: [[5, -1, -1, -1], [-1, -1, -1, -1], [31, -1, -1, -1], [-1, -1, -1, -1]],
      current: 1,
    },
  },
  {
    id: 'ludo-029-team-one-finisher-does-not-end-the-game',
    description: 'Teams: the first player to finish does not end the game; their partner plays on.',
    preset: 'team',
    dice: [1],
    setup: { tokens: [[55, 56, 56, 56], [10, -1, -1, -1], [20, -1, -1, -1], [30, -1, -1, -1]] },
    steps: [
      { move: roll, events: [rolled(0, 1)] },
      {
        move: move(0),
        events: [moved(0, 0, 55, 56), reachedHome(0, 0), playerFinished(0, 1), turnChanged(1)],
      },
    ],
    expect: { current: 1, phase: 'roll', finished: [0] },
  },
  {
    id: 'ludo-030-team-wins-when-both-partners-finish',
    description: 'Teams: the game ends when both partners are home; the losing team ranks by progress.',
    preset: 'team',
    dice: [1],
    setup: {
      tokens: [[56, 56, 56, 56], [10, -1, -1, -1], [55, 56, 56, 56], [20, -1, -1, -1]],
      current: 2,
      finished: [0],
    },
    steps: [
      { move: roll, events: [rolled(2, 1)] },
      {
        move: move(0),
        events: [moved(2, 0, 55, 56), reachedHome(2, 0), playerFinished(2, 2), gameOver([0, 2, 3, 1])],
      },
    ],
    expect: { phase: 'over', finished: [0, 2] },
  },
  {
    id: 'ludo-031-team-ranking-puts-the-winning-team-first',
    description: 'Teams: an opponent who finished earlier still ranks after the winning team.',
    preset: 'team',
    dice: [1],
    setup: {
      tokens: [[56, 56, 56, 56], [56, 56, 56, 56], [55, 56, 56, 56], [20, -1, -1, -1]],
      current: 2,
      finished: [1, 0],
    },
    steps: [
      { move: roll, events: [rolled(2, 1)] },
      {
        move: move(0),
        events: [moved(2, 0, 55, 56), reachedHome(2, 0), playerFinished(2, 3), gameOver([0, 2, 1, 3])],
      },
    ],
    expect: { phase: 'over', finished: [1, 0, 2] },
  },
  {
    id: 'ludo-032-team-finished-player-is-skipped',
    description: 'Teams: a finished player is skipped while their partner is still playing.',
    preset: 'team',
    dice: [2],
    setup: {
      tokens: [[56, 56, 56, 56], [10, -1, -1, -1], [20, -1, -1, -1], [30, -1, -1, -1]],
      current: 3,
      finished: [0],
    },
    steps: [
      { move: roll, events: [rolled(3, 2)] },
      { move: move(0), events: [moved(3, 0, 30, 32), turnChanged(1)] },
    ],
    expect: { tokens: [[56, 56, 56, 56], [10, -1, -1, -1], [20, -1, -1, -1], [32, -1, -1, -1]], current: 1 },
  },
];

function findSeed(wanted) {
  for (let i = 0; ; i++) {
    const seed = createHash('sha256').update(`chaupal-fixture-${i}`).digest('hex');
    let rng = { seed, counter: 0 };
    let ok = true;
    for (const w of wanted) {
      const r = dice(rng);
      if (r.value !== w) {
        ok = false;
        break;
      }
      rng = r.rng;
    }
    if (ok) return seed;
  }
}

const dir = new URL('../ludo/fixtures/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) rmSync(new URL(f, dir));
for (const s of scenarios) {
  const fixture = { id: s.id, requirement: 'FR-03', description: s.description, preset: s.preset };
  if (s.overrides) fixture.overrides = s.overrides;
  fixture.dice = s.dice;
  fixture.seed = findSeed(s.dice);
  if (s.setup) fixture.setup = s.setup;
  fixture.steps = s.steps;
  fixture.expect = s.expect;
  writeFileSync(new URL(`${s.id}.json`, dir), JSON.stringify(fixture, null, 2) + '\n');
}
console.log(`wrote ${scenarios.length} fixtures`);
