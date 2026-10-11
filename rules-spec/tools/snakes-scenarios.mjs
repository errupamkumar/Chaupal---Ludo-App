// Source of the Snakes & Ladders conformance fixtures. Expected events and states are written by
// hand from rules-spec/snakes/RULES.md; this script only finds a seed producing each scenario's dice
// and writes rules-spec/snakes/fixtures/<id>.json.   Run:  node rules-spec/tools/snakes-scenarios.mjs
//
// The "classic" board: ladders 1→38 4→14 9→31 21→42 28→84 36→44 51→67 71→91 80→100;
// snakes 16→6 47→26 49→11 56→53 62→19 64→60 87→24 93→73 95→75 98→78.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dice } from './rng.mjs';

const roll = { type: 'roll' };
const rolled = (player, value) => ({ type: 'rolled', player, value });
const noMove = player => ({ type: 'noMove', player });
const moved = (player, from, to) => ({ type: 'moved', player, from, to });
const climbed = (player, from, to) => ({ type: 'climbed', player, from, to });
const bitten = (player, from, to) => ({ type: 'bitten', player, from, to });
const playerFinished = (player, place) => ({ type: 'playerFinished', player, place });
const turnChanged = player => ({ type: 'turnChanged', player });
const gameOver = ranking => ({ type: 'gameOver', ranking });
const two = { players: 2 };

const scenarios = [
  {
    id: 'snakes-001-roll-moves-from-start',
    description: 'A token starts off the board (0) and moves by the roll; the turn passes.',
    overrides: two,
    dice: [3],
    steps: [
      { legal: { player: 0, moves: [roll] } },
      { legal: { player: 1, moves: [] } },
      { move: roll, events: [rolled(0, 3), moved(0, 0, 3), turnChanged(1)] },
    ],
    expect: { positions: [3, 0], current: 1, phase: 'roll' },
  },
  {
    id: 'snakes-002-ladder-climbs',
    description: 'Landing on the foot of a ladder climbs it.',
    overrides: two,
    dice: [4],
    steps: [{ move: roll, events: [rolled(0, 4), moved(0, 0, 4), climbed(0, 4, 14), turnChanged(1)] }],
    expect: { positions: [14, 0], current: 1 },
  },
  {
    id: 'snakes-003-snake-bites',
    description: 'Landing on a snake head slides down to its tail.',
    overrides: two,
    dice: [4],
    setup: { positions: [12, 0] },
    steps: [{ move: roll, events: [rolled(0, 4), moved(0, 12, 16), bitten(0, 16, 6), turnChanged(1)] }],
    expect: { positions: [6, 0], current: 1 },
  },
  {
    id: 'snakes-004-six-grants-extra-roll',
    description: 'A six moves the token and the same player rolls again.',
    overrides: two,
    dice: [6],
    steps: [{ move: roll, events: [rolled(0, 6), moved(0, 0, 6)] }],
    expect: { positions: [6, 0], current: 0, phase: 'roll' },
  },
  {
    id: 'snakes-005-no-extra-roll-on-six-when-disabled',
    description: 'With extraTurnOnSix off, a six passes the turn like any other roll.',
    overrides: { ...two, extraTurnOnSix: false },
    dice: [6],
    steps: [{ move: roll, events: [rolled(0, 6), moved(0, 0, 6), turnChanged(1)] }],
    expect: { positions: [6, 0], current: 1 },
  },
  {
    id: 'snakes-006-exact-finish-blocks-overshoot',
    description: 'With exactFinish, a roll past 100 does not move the token and passes the turn.',
    overrides: two,
    dice: [5],
    setup: { positions: [97, 0] },
    steps: [{ move: roll, events: [rolled(0, 5), noMove(0), turnChanged(1)] }],
    expect: { positions: [97, 0], current: 1 },
  },
  {
    id: 'snakes-007-overshooting-six-ends-the-turn',
    description: 'A six that cannot be used passes the turn: no extra roll.',
    overrides: two,
    dice: [6],
    setup: { positions: [96, 0] },
    steps: [{ move: roll, events: [rolled(0, 6), noMove(0), turnChanged(1)] }],
    expect: { positions: [96, 0], current: 1 },
  },
  {
    id: 'snakes-008-overshoot-stops-on-100-without-exact-finish',
    description: 'With exactFinish off, a roll past 100 stops on 100 and wins.',
    overrides: { ...two, exactFinish: false },
    dice: [5],
    setup: { positions: [97, 0] },
    steps: [
      {
        move: roll,
        events: [rolled(0, 5), moved(0, 97, 100), playerFinished(0, 1), gameOver([0, 1])],
      },
    ],
    expect: { positions: [100, 0], phase: 'over', finished: [0] },
  },
  {
    id: 'snakes-009-exact-roll-wins',
    description: 'The exact roll reaches 100; with firstFinisher the game is over.',
    overrides: two,
    dice: [3],
    setup: { positions: [97, 40] },
    steps: [
      {
        move: roll,
        events: [rolled(0, 3), moved(0, 97, 100), playerFinished(0, 1), gameOver([0, 1])],
      },
      { legal: { player: 0, moves: [] } },
      { legal: { player: 1, moves: [] } },
    ],
    expect: { positions: [100, 40], phase: 'over', finished: [0] },
  },
  {
    id: 'snakes-010-ladder-to-100-wins',
    description: 'A ladder that ends on 100 finishes the player.',
    overrides: two,
    dice: [3],
    setup: { positions: [77, 0] },
    steps: [
      {
        move: roll,
        events: [
          rolled(0, 3),
          moved(0, 77, 80),
          climbed(0, 80, 100),
          playerFinished(0, 1),
          gameOver([0, 1]),
        ],
      },
    ],
    expect: { positions: [100, 0], phase: 'over' },
  },
  {
    id: 'snakes-011-all-but-one-skips-finished-players',
    description: 'With allButOne, play continues after the first finisher and skips them.',
    overrides: { players: 3, endCondition: 'allButOne' },
    dice: [3, 2, 1],
    setup: { positions: [97, 10, 20] },
    steps: [
      { move: roll, events: [rolled(0, 3), moved(0, 97, 100), playerFinished(0, 1), turnChanged(1)] },
      { move: roll, events: [rolled(1, 2), moved(1, 10, 12), turnChanged(2)] },
      { move: roll, events: [rolled(2, 1), moved(2, 20, 21), climbed(2, 21, 42), turnChanged(1)] },
    ],
    expect: { positions: [100, 12, 42], current: 1, phase: 'roll', finished: [0] },
  },
  {
    id: 'snakes-012-all-but-one-game-over',
    description: 'With allButOne, the game ends when the second-to-last player finishes.',
    overrides: { players: 3, endCondition: 'allButOne' },
    dice: [1],
    setup: { positions: [100, 99, 50], current: 1, finished: [0] },
    steps: [
      {
        move: roll,
        events: [rolled(1, 1), moved(1, 99, 100), playerFinished(1, 2), gameOver([0, 1, 2])],
      },
    ],
    expect: { phase: 'over', finished: [0, 1] },
  },
  {
    id: 'snakes-013-ranking-by-position-then-index',
    description: 'Players who did not finish rank by position, then by player index.',
    overrides: {},
    dice: [1],
    setup: { positions: [99, 30, 30, 45] },
    steps: [
      {
        move: roll,
        events: [rolled(0, 1), moved(0, 99, 100), playerFinished(0, 1), gameOver([0, 3, 1, 2])],
      },
    ],
    expect: { phase: 'over' },
  },
  {
    id: 'snakes-014-illegal-moves-are-rejected',
    description: 'Only the current player may roll, and only the roll move exists.',
    overrides: two,
    dice: [],
    steps: [
      { legal: { player: 0, moves: [roll] } },
      { legal: { player: 1, moves: [] } },
      { move: { type: 'move', token: 0 }, illegal: true },
      { move: { type: 'jump' }, illegal: true },
    ],
    expect: { positions: [0, 0], current: 0, phase: 'roll' },
  },
  {
    id: 'snakes-015-nothing-is-legal-after-game-over',
    description: 'Once the game is over, no player may roll.',
    overrides: two,
    dice: [],
    setup: { positions: [100, 0], finished: [0], phase: 'over' },
    steps: [
      { legal: { player: 0, moves: [] } },
      { legal: { player: 1, moves: [] } },
      { move: roll, illegal: true },
    ],
    expect: { phase: 'over' },
  },
  {
    id: 'snakes-016-four-player-turn-order',
    description: 'Four players roll in order, with ladders taken on the way.',
    overrides: {},
    dice: [1, 2, 3, 4],
    steps: [
      { move: roll, events: [rolled(0, 1), moved(0, 0, 1), climbed(0, 1, 38), turnChanged(1)] },
      { move: roll, events: [rolled(1, 2), moved(1, 0, 2), turnChanged(2)] },
      { move: roll, events: [rolled(2, 3), moved(2, 0, 3), turnChanged(3)] },
      { move: roll, events: [rolled(3, 4), moved(3, 0, 4), climbed(3, 4, 14), turnChanged(0)] },
    ],
    expect: { positions: [38, 2, 3, 14], current: 0 },
  },
  {
    id: 'snakes-017-six-then-ladder',
    description: 'After a six the player rolls again; the second roll reaches a ladder.',
    overrides: two,
    dice: [6, 3],
    steps: [
      { move: roll, events: [rolled(0, 6), moved(0, 0, 6)] },
      { move: roll, events: [rolled(0, 3), moved(0, 6, 9), climbed(0, 9, 31), turnChanged(1)] },
    ],
    expect: { positions: [31, 0], current: 1 },
  },
  {
    id: 'snakes-018-long-snake-near-the-end',
    description: 'The snake on 98 sends the token back to 78.',
    overrides: two,
    dice: [4],
    setup: { positions: [94, 0] },
    steps: [{ move: roll, events: [rolled(0, 4), moved(0, 94, 98), bitten(0, 98, 78), turnChanged(1)] }],
    expect: { positions: [78, 0], current: 1 },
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

const dir = new URL('../snakes/fixtures/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) rmSync(new URL(f, dir));
for (const s of scenarios) {
  const fixture = { id: s.id, requirement: 'FR-05', description: s.description, preset: 'classic' };
  if (s.overrides && Object.keys(s.overrides).length > 0) fixture.overrides = s.overrides;
  fixture.dice = s.dice;
  fixture.seed = findSeed(s.dice);
  if (s.setup) fixture.setup = s.setup;
  fixture.steps = s.steps;
  fixture.expect = s.expect;
  writeFileSync(new URL(`${s.id}.json`, dir), JSON.stringify(fixture, null, 2) + '\n');
}
console.log(`wrote ${scenarios.length} fixtures`);
