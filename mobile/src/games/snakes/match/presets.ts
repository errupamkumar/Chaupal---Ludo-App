/**
 * Snakes & Ladders boards and setups (FR-05). Boards mirror rules-spec/snakes/presets.json; the
 * conformance test checks they stay identical.
 */
import { BOT_AVATAR, type PlayMode, type SeatPlayer } from '../../core/players';
import type { Jump, SnakesConfig } from '../engine/types';

const jumps = (pairs: readonly [number, number][]): Jump[] =>
  pairs.map(([from, to]) => ({ from, to }));

const RULES = {
  players: 4,
  exactFinish: true,
  extraTurnOnSix: true,
  endCondition: 'firstFinisher',
} as const;

export const SNAKES_BOARDS: Readonly<Record<string, SnakesConfig>> = {
  classic: {
    players: RULES.players,
    ladders: jumps([
      [1, 38],
      [4, 14],
      [9, 31],
      [21, 42],
      [28, 84],
      [36, 44],
      [51, 67],
      [71, 91],
      [80, 100],
    ]),
    snakes: jumps([
      [16, 6],
      [47, 26],
      [49, 11],
      [56, 53],
      [62, 19],
      [64, 60],
      [87, 24],
      [93, 73],
      [95, 75],
      [98, 78],
    ]),
    exactFinish: RULES.exactFinish,
    extraTurnOnSix: RULES.extraTurnOnSix,
    endCondition: RULES.endCondition,
  },
  jungle: {
    players: RULES.players,
    ladders: jumps([
      [3, 22],
      [5, 8],
      [11, 26],
      [20, 29],
      [27, 56],
      [36, 55],
      [50, 91],
      [57, 76],
      [72, 84],
      [88, 99],
    ]),
    snakes: jumps([
      [17, 4],
      [19, 7],
      [32, 10],
      [34, 12],
      [62, 18],
      [67, 51],
      [74, 35],
      [89, 53],
      [92, 70],
      [97, 78],
    ]),
    exactFinish: RULES.exactFinish,
    extraTurnOnSix: RULES.extraTurnOnSix,
    endCondition: RULES.endCondition,
  },
  temple: {
    players: RULES.players,
    ladders: jumps([
      [2, 23],
      [8, 34],
      [20, 77],
      [32, 68],
      [41, 79],
      [74, 88],
      [85, 95],
    ]),
    snakes: jumps([
      [29, 9],
      [38, 15],
      [47, 5],
      [53, 33],
      [62, 37],
      [86, 54],
      [92, 70],
      [97, 25],
      [99, 63],
    ]),
    exactFinish: RULES.exactFinish,
    extraTurnOnSix: RULES.extraTurnOnSix,
    endCondition: RULES.endCondition,
  },
};

export const SNAKES_BOARD_NAMES: readonly string[] = ['classic', 'jungle', 'temple'];

export interface SnakesSetupChoices {
  readonly board: string;
  readonly players: number;
  readonly mode: PlayMode;
  readonly me: Pick<SeatPlayer, 'name' | 'avatar'>;
  readonly friends?: readonly Pick<SeatPlayer, 'name' | 'avatar'>[];
}

export function buildSnakesSetup(choices: SnakesSetupChoices): {
  config: SnakesConfig;
  board: string;
  players: SeatPlayer[];
  mode: PlayMode;
} {
  const board = SNAKES_BOARDS[choices.board] ? choices.board : 'classic';
  const config = { ...(SNAKES_BOARDS[board] as SnakesConfig), players: choices.players };
  const players: SeatPlayer[] = Array.from({ length: choices.players }, (_, seat) => {
    if (seat === 0) {
      return { controller: 'human', ...choices.me };
    }
    if (choices.mode === 'computer') {
      return { controller: 'bot', name: '', avatar: BOT_AVATAR };
    }
    const friend = choices.friends?.[seat - 1];
    return { controller: 'human', name: friend?.name ?? '', avatar: friend?.avatar ?? '🙂' };
  });
  return { config, board, players, mode: choices.mode };
}

/** Pause before the computer rolls, and after each roll for the token to finish moving. */
export const SNAKES_TIMING = { botThinkMs: 800, stepMs: 150, jumpMs: 650 } as const;
