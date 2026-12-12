import { createHash } from 'crypto';
import { readSpecJson } from '../../core/rulesSpec.test-helpers';
import type { LudoConfig, LudoState } from '../engine/types';
import {
  currentController,
  finalRanking,
  forcedHumanMove,
  initialLudoMatch,
  ludoMatchReducer,
  matchCleared,
  moveRequested,
  movableTokensForHuman,
  offlineMatchStarted,
  pendingBotMove,
  type LudoMatchState,
} from './ludoMatchSlice';

const presets = readSpecJson<Record<string, LudoConfig>>('ludo', 'presets.json');
const quick = presets.quick as LudoConfig;
const seed = (t: string) => createHash('sha256').update(t).digest('hex');

function started(): LudoMatchState {
  return ludoMatchReducer(
    initialLudoMatch,
    offlineMatchStarted({
      config: quick,
      seed: seed('m'),
      controllers: ['human', 'bot'],
    }),
  );
}

function withGame(match: LudoMatchState, patch: Partial<LudoState>): LudoMatchState {
  return { ...match, game: { ...(match.game as LudoState), ...patch } };
}

describe('FR-06 offline Ludo match vs computer', () => {
  it('starts a match with one controller per player', () => {
    const match = started();
    expect(match.game?.phase).toBe('roll');
    expect(currentController(match)).toBe('human');
    expect(pendingBotMove(match)).toBeUndefined();
  });

  it('refuses a setup without one controller per player', () => {
    expect(() =>
      ludoMatchReducer(
        initialLudoMatch,
        offlineMatchStarted({
          config: quick,
          seed: seed('m'),
          controllers: ['human'],
        }),
      ),
    ).toThrow(RangeError);
  });

  it('applies legal moves through the engine and records their events', () => {
    const match = ludoMatchReducer(started(), moveRequested({ type: 'roll' }));
    expect(match.moveCount).toBe(1);
    expect(match.lastEvents[0]).toMatchObject({ type: 'rolled', player: 0 });
    expect(match.error).toBeNull();
  });

  it('keeps the state and reports an error for an illegal move', () => {
    const before = started();
    const after = ludoMatchReducer(before, moveRequested({ type: 'move', token: 0 }));
    expect(after.game).toBe(before.game);
    expect(after.error).toMatch(/illegal move/);
  });

  it('ignores moves when no match is running', () => {
    expect(ludoMatchReducer(initialLudoMatch, moveRequested({ type: 'roll' }))).toBe(
      initialLudoMatch,
    );
    expect(currentController(initialLudoMatch)).toBeNull();
    expect(movableTokensForHuman(initialLudoMatch)).toEqual([]);
    expect(finalRanking(initialLudoMatch)).toBeNull();
  });

  it("asks the bot for a move on the bot's turn", () => {
    const botTurn = withGame(started(), { current: 1 });
    expect(currentController(botTurn)).toBe('bot');
    expect(pendingBotMove(botTurn)).toEqual({ type: 'roll' });
    expect(movableTokensForHuman(botTurn)).toEqual([]);
  });

  it('offers the human the movable tokens and auto-plays a forced move', () => {
    // A 6 with one token out and one in the yard: two different moves, so the player chooses.
    const twoChoices = withGame(started(), {
      phase: 'move',
      dice: 6,
      tokens: [
        [10, -1],
        [-1, -1],
      ],
    });
    expect(movableTokensForHuman(twoChoices)).toEqual([0, 1]);
    expect(forcedHumanMove(twoChoices)).toBeUndefined();

    // The first 6 with every token in the yard: any token gives the same game, so it is played.
    const firstSix = withGame(started(), { phase: 'move', dice: 6 });
    expect(movableTokensForHuman(firstSix)).toEqual([0, 1]);
    expect(forcedHumanMove(firstSix)).toEqual({ type: 'move', token: 0 });

    // Two tokens stacked on one square: the same.
    const stacked = withGame(started(), {
      phase: 'move',
      dice: 2,
      tokens: [
        [7, 7],
        [-1, -1],
      ],
    });
    expect(forcedHumanMove(stacked)).toEqual({ type: 'move', token: 0 });

    const oneChoice = withGame(started(), {
      phase: 'move',
      dice: 3,
      tokens: [
        [10, -1],
        [-1, -1],
      ],
    });
    expect(forcedHumanMove(oneChoice)).toEqual({ type: 'move', token: 0 });
  });

  it('reports the ranking once the game is over, and clears', () => {
    const almost = withGame(started(), {
      phase: 'move',
      dice: 3,
      tokens: [
        [53, 56],
        [10, -1],
      ],
    });
    const over = ludoMatchReducer(almost, moveRequested({ type: 'move', token: 0 }));
    expect(finalRanking(over)).toEqual([0, 1]);
    expect(currentController(over)).toBeNull();
    expect(ludoMatchReducer(over, matchCleared())).toEqual(initialLudoMatch);
  });

  it('plays the computer at the level chosen for the match', () => {
    const base = ludoMatchReducer(
      initialLudoMatch,
      offlineMatchStarted({
        config: quick,
        seed: seed('levels'),
        controllers: ['bot', 'human'],
        difficulty: 'hard',
        colorOffset: 6,
        mode: 'computer',
        players: [
          { controller: 'bot', name: '', avatar: '🤖' },
          { controller: 'human', name: 'Me', avatar: '🙂' },
        ],
      }),
    );
    expect(base.difficulty).toBe('hard');
    expect(base.colorOffset).toBe(2);
    expect(pendingBotMove(base)).toEqual({ type: 'roll' });
  });

  it('refuses names that do not match the seats', () => {
    expect(() =>
      ludoMatchReducer(
        initialLudoMatch,
        offlineMatchStarted({
          config: quick,
          seed: seed('m'),
          controllers: ['human', 'bot'],
          players: [{ controller: 'human', name: 'Me', avatar: '🙂' }],
        }),
      ),
    ).toThrow(RangeError);
  });
});
