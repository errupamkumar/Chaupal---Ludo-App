import { createHash } from 'crypto';
import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import type { SeatPlayer } from '../../core/players';
import type { SnakesConfig, SnakesEvent, SnakesState } from '../engine/types';
import { buildSnakesSetup, SNAKES_BOARDS, SNAKES_BOARD_NAMES } from './presets';
import {
  currentSnakesController,
  initialSnakesMatch,
  snakesMatchCleared,
  snakesMatchReducer,
  snakesMatchStarted,
  snakesNotice,
  snakesRanking,
  snakesRolled,
  type SnakesMatchState,
} from './snakesMatchSlice';

const seed = (t: string) => createHash('sha256').update(t).digest('hex');
const me = { name: 'Pinky', avatar: '👧' };

function started(mode: 'computer' | 'local' = 'computer'): SnakesMatchState {
  const setup = buildSnakesSetup({ board: 'jungle', players: 2, mode, me });
  return snakesMatchReducer(initialSnakesMatch, snakesMatchStarted({ ...setup, seed: seed('s') }));
}

describe('FR-05 Snakes & Ladders boards', () => {
  it('match the shared presets in rules-spec', () => {
    const shared = readSpecJson<Record<string, SnakesConfig>>('snakes', 'presets.json');
    expect(SNAKES_BOARDS).toEqual(shared);
    expect([...SNAKES_BOARD_NAMES].sort()).toEqual(Object.keys(shared).sort());
  });

  it('falls back to the classic board for an unknown name', () => {
    const setup = buildSnakesSetup({ board: 'moon', players: 3, mode: 'computer', me });
    expect(setup.board).toBe('classic');
    expect(setup.config.players).toBe(3);
    expect(setup.players.map(p => p.controller)).toEqual(['human', 'bot', 'bot']);
  });
});

describe('FR-05 offline Snakes & Ladders match', () => {
  it('starts with the owner to roll and names for every seat', () => {
    const match = started();
    expect(match.board).toBe('jungle');
    expect(currentSnakesController(match)).toBe('human');
    expect(match.players[0]).toEqual({ controller: 'human', ...me });
  });

  it('refuses a setup without one player per seat', () => {
    const setup = buildSnakesSetup({ board: 'classic', players: 2, mode: 'computer', me });
    const players: SeatPlayer[] = setup.players.slice(0, 1);
    expect(() =>
      snakesMatchReducer(
        initialSnakesMatch,
        snakesMatchStarted({ ...setup, players, seed: seed('x') }),
      ),
    ).toThrow(RangeError);
  });

  it('rolls through the engine and remembers the last roll', () => {
    const match = snakesMatchReducer(started(), snakesRolled());
    expect(match.moveCount).toBe(1);
    expect(match.lastRoll?.player).toBe(0);
    expect(match.lastEvents[0]?.type).toBe('rolled');
  });

  it('plays a whole pass-and-play game to a ranking', () => {
    let match = started('local');
    expect(match.controllers).toEqual(['human', 'human']);
    while (!snakesRanking(match)) {
      match = snakesMatchReducer(match, snakesRolled());
    }
    expect([...(snakesRanking(match) ?? [])].sort()).toEqual([0, 1]);
    expect(currentSnakesController(match)).toBeNull();
    // Rolling after the end is refused without changing the game.
    const after = snakesMatchReducer(match, snakesRolled());
    expect(after.game).toBe(match.game);
    expect(after.error).not.toBeNull();
  });

  it('does nothing without a game and clears back to the start', () => {
    expect(snakesMatchReducer(initialSnakesMatch, snakesRolled())).toBe(initialSnakesMatch);
    expect(snakesMatchReducer(started(), snakesMatchCleared())).toEqual(initialSnakesMatch);
    expect(currentSnakesController(initialSnakesMatch)).toBeNull();
  });

  it('keeps the previous roll when events contain none', () => {
    const match = { ...started(), lastRoll: { player: 1, value: 4 } };
    const game = match.game as SnakesState;
    const over = { ...match, game: { ...game, phase: 'over' as const } };
    expect(snakesMatchReducer(over, snakesRolled()).lastRoll).toEqual({ player: 1, value: 4 });
  });

  it('announces the most notable event', () => {
    const ev = (type: SnakesEvent['type']) => ({ type, player: 0, from: 1, to: 2 } as SnakesEvent);
    expect(snakesNotice([ev('moved'), ev('climbed')])).toBe('snakes.climbed');
    expect(snakesNotice([ev('moved'), ev('bitten')])).toBe('snakes.bitten');
    expect(snakesNotice([{ type: 'playerFinished', player: 0, place: 1 }])).toBe('snakes.finished');
    expect(snakesNotice([{ type: 'noMove', player: 0 }])).toBe('snakes.exactRoll');
    expect(snakesNotice([ev('moved')])).toBeNull();
  });
});
