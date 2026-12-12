import { uniform, type RngState } from '../core/rng';
import { DIFFICULTIES, type Difficulty } from '../ludo/ai/ludoBot';
import { CLASSIC_CONFIG, QUICK_CONFIG, TEAM_CONFIG } from '../ludo/match/presets';
import type { LudoConfig } from '../ludo/engine/types';
import { SNAKES_BOARDS, SNAKES_BOARD_NAMES } from '../snakes/match/presets';
import type { SnakesConfig } from '../snakes/engine/types';
import { initialState } from '../ludo/engine/ludo';
import {
  chiSquareUniform,
  faceCounts,
  ludoViolations,
  playLudo,
  playSnakes,
  seedFor,
  type GameReport,
} from './simulate';

/**
 * Phase 2 simulation: thousands of whole games, computer against computer, with every move checked
 * against the rules and every state checked for impossible positions. Seeds are fixed, so a
 * failure always reproduces. SIM_GAMES=<n> plays more (or fewer) games per table.
 */
const GAMES = Number(process.env.SIM_GAMES ?? 0) || 1000;
/** Chi-square critical value, 5 degrees of freedom, p = 0.001. */
const CHI2_DF5_P001 = 20.515;
/** Chi-square critical value, 35 degrees of freedom, p = 0.001. */
const CHI2_DF35_P001 = 66.619;

interface LudoTable {
  readonly name: string;
  readonly config: LudoConfig;
  readonly levels: (game: number) => Difficulty[];
}

const mixedLevels = (players: number) => (game: number) =>
  Array.from({ length: players }, (_, p) => DIFFICULTIES[(game + p) % 3] as Difficulty);

const LUDO_TABLES: LudoTable[] = [
  { name: 'quick, 2 players', config: QUICK_CONFIG, levels: mixedLevels(2) },
  { name: 'classic, 2 players', config: { ...CLASSIC_CONFIG, players: 2 }, levels: mixedLevels(2) },
  { name: 'classic, 3 players', config: { ...CLASSIC_CONFIG, players: 3 }, levels: mixedLevels(3) },
  { name: 'classic, 4 players', config: CLASSIC_CONFIG, levels: mixedLevels(4) },
  { name: 'team up, 2 v 2', config: TEAM_CONFIG, levels: mixedLevels(4) },
];

const ludoReports = new Map<string, GameReport[]>();
const snakesReports = new Map<string, GameReport[]>();

function ludoGames(table: LudoTable): GameReport[] {
  let reports = ludoReports.get(table.name);
  if (!reports) {
    reports = Array.from({ length: GAMES }, (_, game) =>
      playLudo(table.config, seedFor(`ludo:${table.name}:${game}`), table.levels(game)),
    );
    ludoReports.set(table.name, reports);
  }
  return reports;
}

function snakesGames(board: string, players: number): GameReport[] {
  const key = `${board}:${players}`;
  let reports = snakesReports.get(key);
  if (!reports) {
    const config = { ...(SNAKES_BOARDS[board] as SnakesConfig), players };
    reports = Array.from({ length: GAMES }, (_, game) =>
      playSnakes(config, seedFor(`snakes:${key}:${game}`)),
    );
    snakesReports.set(key, reports);
  }
  return reports;
}

function expectNoViolations(reports: readonly GameReport[]): void {
  const bad = reports.flatMap((r, game) => r.violations.map(v => `game ${game}: ${v}`));
  expect(bad.slice(0, 5)).toEqual([]);
}

describe('Phase 2 simulation: Ludo, computer against computer', () => {
  jest.setTimeout(600_000);

  it.each(LUDO_TABLES.map(t => [t.name, t] as const))(
    '%s: every game ends with a full ranking and no illegal move or impossible state',
    (_, table) => {
      const reports = ludoGames(table);
      expectNoViolations(reports);
      const expectedRanking = Array.from({ length: table.config.players }, (__, i) => i);
      for (const report of reports) {
        expect([...report.ranking].sort((a, b) => a - b)).toEqual(expectedRanking);
      }
    },
  );

  it('exercises the special rules: captures, third-six forfeits and turns with no move', () => {
    const all = LUDO_TABLES.flatMap(ludoGames);
    expect(all.reduce((n, r) => n + r.captures, 0)).toBeGreaterThan(all.length);
    expect(all.reduce((n, r) => n + r.forfeits, 0)).toBeGreaterThan(0);
    expect(all.reduce((n, r) => n + r.noMoves, 0)).toBeGreaterThan(all.length);
  });

  it('keeps games to a sensible length (no endless loops)', () => {
    for (const table of LUDO_TABLES) {
      const plies = ludoGames(table).map(r => r.plies);
      expect(Math.max(...plies)).toBeLessThan(4_000);
    }
  });

  it('the dice in real games are fair (chi-square, p = 0.001)', () => {
    const dice = LUDO_TABLES.flatMap(ludoGames).flatMap(r => r.dice);
    const counts = faceCounts(dice);
    expect(dice.length).toBeGreaterThan(GAMES * LUDO_TABLES.length * 200);
    expect(chiSquareUniform(counts)).toBeLessThan(CHI2_DF5_P001);
    for (const count of counts) {
      expect(Math.abs(count / dice.length - 1 / 6)).toBeLessThan(0.005);
    }
  });

  it('the stronger computer wins more often (levels mean something)', () => {
    const quick = ludoGames(LUDO_TABLES[0] as LudoTable);
    let hardWins = 0;
    let hardGames = 0;
    quick.forEach((report, game) => {
      const levels = mixedLevels(2)(game);
      const hardSeat = levels.indexOf('hard');
      const easySeat = levels.indexOf('easy');
      if (hardSeat >= 0 && easySeat >= 0) {
        hardGames += 1;
        hardWins += report.ranking[0] === hardSeat ? 1 : 0;
      }
    });
    expect(hardGames).toBeGreaterThan(0);
    expect(hardWins / hardGames).toBeGreaterThan(0.6);
  });
});

describe('Phase 2 simulation: Snakes & Ladders', () => {
  jest.setTimeout(600_000);

  const tables = SNAKES_BOARD_NAMES.flatMap(board => [2, 3, 4].map(p => [board, p] as const));

  it.each(tables)(
    '%s board, %i players: every game ends, nobody rests on a snake or ladder',
    (board, players) => {
      const reports = snakesGames(board, players);
      expectNoViolations(reports);
      for (const report of reports) {
        expect(report.ranking).toHaveLength(players);
      }
    },
  );

  it('the dice in real games are fair (chi-square, p = 0.001)', () => {
    const dice = tables.flatMap(([b, p]) => snakesGames(b, p)).flatMap(r => r.dice);
    expect(dice.length).toBeGreaterThan(GAMES * tables.length * 40);
    expect(chiSquareUniform(faceCounts(dice))).toBeLessThan(CHI2_DF5_P001);
  });
});

describe('Phase 2 dice fairness of the RNG itself', () => {
  it('600 000 rolls from one seed are uniform (chi-square, p = 0.001)', () => {
    let rng: RngState = { seed: seedFor('fairness'), counter: 0 };
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 600_000; i++) {
      const [face, next] = uniform(rng, 6);
      counts[face] = (counts[face] ?? 0) + 1;
      rng = next;
    }
    expect(chiSquareUniform(counts)).toBeLessThan(CHI2_DF5_P001);
  });

  it('consecutive rolls are independent (pairs chi-square, 35 df, p = 0.001)', () => {
    let rng: RngState = { seed: seedFor('pairs'), counter: 0 };
    const pairs = new Array<number>(36).fill(0);
    let previous: number | null = null;
    for (let i = 0; i < 360_000; i++) {
      const [face, next] = uniform(rng, 6);
      rng = next;
      if (previous !== null) {
        pairs[previous * 6 + face] = (pairs[previous * 6 + face] ?? 0) + 1;
        previous = null;
      } else {
        previous = face;
      }
    }
    expect(chiSquareUniform(pairs)).toBeLessThan(CHI2_DF35_P001);
  });

  it('the first roll of a new game does not depend on the seed pattern', () => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (let game = 0; game < 30_000; game++) {
      const [face] = uniform({ seed: seedFor(`first:${game}`), counter: 0 }, 6);
      counts[face] = (counts[face] ?? 0) + 1;
    }
    expect(chiSquareUniform(counts)).toBeLessThan(CHI2_DF5_P001);
  });

  it('a biased die would be caught by the same test', () => {
    // 1 % more sixes over 600 000 rolls is far above the critical value.
    const biased = [99_400, 99_400, 99_400, 99_400, 99_400, 103_000];
    expect(chiSquareUniform(biased)).toBeGreaterThan(CHI2_DF5_P001);
  });
});

describe('Phase 2 simulation checks catch real problems', () => {
  const start = initialState(CLASSIC_CONFIG, seedFor('checker'));

  it('accepts a fresh game', () => {
    expect(ludoViolations(start)).toEqual([]);
  });

  it('flags two opponents on the same unsafe square (a capture that did not happen)', () => {
    // Seat 0 at position 2 and seat 1 at position 41 are both global square 2 (not safe).
    const tokens = start.tokens.map(row => [...row]);
    (tokens[0] as number[])[0] = 2;
    (tokens[1] as number[])[0] = 41;
    expect(ludoViolations({ ...start, tokens })).toContain('opponents share unsafe square 2');
  });

  it('allows opponents to share a safe square', () => {
    const tokens = start.tokens.map(row => [...row]);
    (tokens[0] as number[])[0] = 8;
    (tokens[1] as number[])[0] = 47;
    expect(ludoViolations({ ...start, tokens })).toEqual([]);
  });

  it('flags impossible positions and a player home but not finished', () => {
    const tokens = start.tokens.map(row => [...row]);
    (tokens[2] as number[])[1] = 57;
    (tokens[3] as number[]).fill(56);
    const problems = ludoViolations({ ...start, tokens });
    expect(problems).toContain('player 2 token at impossible position 57');
    expect(problems.some(p => p.startsWith('player 3: all-home=true'))).toBe(true);
  });
});
