import { createHash } from 'crypto';
import { uniform, type RngState } from '../../core/rng';
import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import { apply, initialState, isTerminal, legalMoves, result } from '../engine/ludo';
import type { LudoConfig, LudoMove, LudoState } from '../engine/types';
import {
  chooseMove,
  chooseMoveAt,
  DIFFICULTIES,
  isThreatened,
  threatCount,
  type Difficulty,
} from './ludoBot';

const presets = readSpecJson<Record<string, LudoConfig>>('ludo', 'presets.json');
const quick = presets.quick as LudoConfig;
const seed = (text: string) => createHash('sha256').update(text).digest('hex');

function withTokens(tokens: number[][], extra: Partial<LudoState> = {}): LudoState {
  return { ...initialState(quick, seed('bot')), tokens, ...extra };
}

describe('FR-06 Ludo computer opponent', () => {
  it('rolls when it is time to roll', () => {
    expect(chooseMove(initialState(quick, seed('roll')))).toEqual({
      type: 'roll',
    });
  });

  it('has nothing to do when the game is over', () => {
    expect(chooseMove({ ...initialState(quick, seed('over')), phase: 'over' })).toBeUndefined();
  });

  it('prefers a capture over plain progress', () => {
    // Token 0 at 2 can hit the yellow token on global 5 (seat 2 pos 31) with a 3.
    const state = withTokens(
      [
        [2, 20],
        [31, -1],
      ],
      { phase: 'move', dice: 3 },
    );
    expect(chooseMove(state)).toEqual({ type: 'move', token: 0 });
  });

  it('prefers bringing a token home', () => {
    const state = withTokens(
      [
        [10, 53],
        [-1, -1],
      ],
      { phase: 'move', dice: 3 },
    );
    expect(chooseMove(state)).toEqual({ type: 'move', token: 1 });
  });

  it('prefers entering a token when a six is rolled and nothing better exists', () => {
    const state = withTokens(
      [
        [10, -1],
        [-1, -1],
      ],
      { phase: 'move', dice: 6 },
    );
    expect(chooseMove(state)).toEqual({ type: 'move', token: 1 });
  });

  it('moves a threatened token to safety', () => {
    // Yellow at global 1 (seat 2 pos 27) threatens red token 0 at global 4; moving 4 reaches star 8.
    const state = withTokens(
      [
        [4, 20],
        [27, -1],
      ],
      { phase: 'move', dice: 4 },
    );
    expect(isThreatened(state, 0, 4)).toBe(true);
    expect(chooseMove(state)).toEqual({ type: 'move', token: 0 });
  });

  it('never treats safe squares, the yard or the home column as threatened', () => {
    const state = withTokens([
      [8, -1],
      [27, 53],
    ]);
    expect(isThreatened(state, 0, 8)).toBe(false);
    expect(isThreatened(state, 0, -1)).toBe(false);
    expect(isThreatened(state, 1, 53)).toBe(false);
  });

  it('always picks a legal move', () => {
    let state = initialState(presets.classic as LudoConfig, seed('legal'));
    for (let ply = 0; ply < 400 && !isTerminal(state); ply++) {
      const move = chooseMove(state) as LudoMove;
      expect(legalMoves(state, state.current)).toContainEqual(move);
      state = apply(state, move).state;
    }
  });

  // Skill is measured with 4 tokens: in Quick (2 tokens) only ~47 % of turns offer a real
  // choice, so dice luck dominates and win rate says little about the bot.
  it('beats a random player in more than 80 % of 4-token games', () => {
    const games = 150;
    const fourTokens: LudoConfig = { ...quick, tokensPerPlayer: 4 };
    let botWins = 0;
    for (let g = 0; g < games; g++) {
      let state = initialState(fourTokens, seed(`match-${g}`));
      let policy: RngState = { seed: seed(`random-${g}`), counter: 0 };
      const botSeat = g % 2; // alternate who starts
      while (!isTerminal(state)) {
        let move: LudoMove;
        if (state.current === botSeat) {
          move = chooseMove(state) as LudoMove;
        } else {
          const legal = legalMoves(state, state.current);
          const [i, next] = uniform(policy, legal.length);
          policy = next;
          move = legal[i] as LudoMove;
        }
        state = apply(state, move).state;
      }
      if (result(state).ranking[0] === botSeat) {
        botWins++;
      }
    }
    expect(botWins / games).toBeGreaterThan(0.8);
  });
});

function winRate(a: Difficulty, b: Difficulty, games: number): number {
  const fourTokens: LudoConfig = { ...quick, tokensPerPlayer: 4 };
  let wins = 0;
  for (let g = 0; g < games; g++) {
    let state = initialState(fourTokens, seed(`level-${a}-${b}-${g}`));
    const aSeat = g % 2; // alternate who starts
    while (!isTerminal(state)) {
      const level = state.current === aSeat ? a : b;
      state = apply(state, chooseMoveAt(state, level) as LudoMove).state;
    }
    wins += result(state).ranking[0] === aSeat ? 1 : 0;
  }
  return wins / games;
}

describe('FR-06 computer difficulty levels', () => {
  it.each(DIFFICULTIES)('%s always picks a legal move, also in team play', level => {
    for (const config of [presets.classic, presets.team] as LudoConfig[]) {
      let state = initialState(config, seed(`legal-${level}`));
      for (let ply = 0; ply < 300 && !isTerminal(state); ply++) {
        const move = chooseMoveAt(state, level) as LudoMove;
        expect(legalMoves(state, state.current)).toContainEqual(move);
        state = apply(state, move).state;
      }
    }
  });

  it.each(DIFFICULTIES)('%s is deterministic for a given position', level => {
    const state = withTokens(
      [
        [2, 20],
        [31, -1],
      ],
      { phase: 'move', dice: 3 },
    );
    expect(chooseMoveAt(state, level)).toEqual(chooseMoveAt(state, level));
  });

  it('plays the only move without thinking', () => {
    const state = withTokens(
      [
        [10, -1],
        [-1, -1],
      ],
      { phase: 'move', dice: 3 },
    );
    expect(chooseMoveAt(state, 'hard')).toEqual({ type: 'move', token: 0 });
  });

  it('hard takes a capture', () => {
    const state = withTokens(
      [
        [2, 20],
        [31, -1],
      ],
      { phase: 'move', dice: 3 },
    );
    expect(chooseMoveAt(state, 'hard')).toEqual({ type: 'move', token: 0 });
  });

  it('never counts the partner as a threat in team play', () => {
    // Player 2 (seat 2, partner of 0) stands 3 squares behind red token 0 at global 4.
    const team = initialState(presets.team as LudoConfig, seed('team'));
    const state: LudoState = {
      ...team,
      tokens: [
        [4, -1, -1, -1],
        [-1, -1, -1, -1],
        [27, -1, -1, -1],
        [-1, -1, -1, -1],
      ],
    };
    expect(threatCount(state, 0, 4)).toBe(0);
    expect(threatCount(state, 1, 0)).toBe(0); // safe start square
  });

  it('counts yard tokens as threats on an unsafe start square', () => {
    const noSafe = { ...quick, safeSquares: [] };
    const state: LudoState = {
      ...initialState(noSafe, seed('start')),
      tokens: [
        [26, -1],
        [-1, -1],
      ], // red pos 26 = global 26 = yellow start
    };
    expect(threatCount(state, 0, 26)).toBe(1);
  });

  // Ludo is mostly luck: over many 4-token games a better level wins measurably more often.
  it('medium and hard beat easy in more than 85 % of games', () => {
    expect(winRate('medium', 'easy', 200)).toBeGreaterThan(0.85);
    expect(winRate('hard', 'easy', 200)).toBeGreaterThan(0.85);
  });

  it('hard beats medium in more games than it loses', () => {
    expect(winRate('hard', 'medium', 400)).toBeGreaterThan(0.52);
  });
});
