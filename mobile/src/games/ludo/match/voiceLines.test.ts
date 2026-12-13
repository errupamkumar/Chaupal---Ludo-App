import { HOP_MS } from './cues';
import type { Controller } from './ludoMatchSlice';
import { ludoVoiceLine, turnLine, type VoiceContext } from './voiceLines';

const vsComputer: VoiceContext = {
  controllers: ['human', 'bot', 'bot', 'bot'] as Controller[],
  mode: 'computer',
  name: p => `P${p}`,
};
const friends: VoiceContext = {
  controllers: ['human', 'human', 'human'] as Controller[],
  mode: 'local',
  name: p => ['Asha', 'Ravi', 'Meena'][p] ?? '?',
};

describe('FR-02 spoken game moments (Ludo)', () => {
  it('tells the person whose turn it is, by name when friends share the phone', () => {
    expect(ludoVoiceLine([{ type: 'turnChanged', player: 0 }], vsComputer)).toMatchObject({
      key: 'voice.yourTurn',
    });
    expect(ludoVoiceLine([{ type: 'turnChanged', player: 2 }], friends)).toMatchObject({
      key: 'voice.turnOf',
      params: { name: 'Meena' },
    });
    // The computer's turns are not announced.
    expect(ludoVoiceLine([{ type: 'turnChanged', player: 1 }], vsComputer)).toBeNull();
    expect(turnLine(3, vsComputer)).toBeNull();
  });

  it('cheers a cut by the player and warns when the computer cuts them', () => {
    const cut = (by: number, player: number) =>
      ludoVoiceLine(
        [
          { type: 'rolled', player: by, value: 4 },
          { type: 'moved', player: by, token: 0, from: 10, to: 14 },
          { type: 'captured', player, token: 1, by },
          { type: 'turnChanged', player: (by + 1) % 4 },
        ],
        vsComputer,
      );
    // After the 4 hops of the move, plus a short settle.
    expect(cut(0, 1)).toEqual({ key: 'voice.youCut', delayMs: 4 * HOP_MS + 250 });
    expect(cut(1, 0)).toMatchObject({ key: 'voice.youWereCut' });
    // Computer cuts computer: nothing to say, except whose turn is next.
    expect(cut(2, 3)).toBeNull();
    expect(cut(3, 2)).toMatchObject({ key: 'voice.yourTurn' });
  });

  it('names who cut whom between friends', () => {
    expect(
      ludoVoiceLine([{ type: 'captured', player: 1, token: 0, by: 2 }], friends),
    ).toMatchObject({ key: 'voice.playerCut', params: { name: 'Meena' } });
  });

  it('celebrates a token reaching home and reports three sixes', () => {
    expect(
      ludoVoiceLine(
        [
          { type: 'moved', player: 0, token: 0, from: 53, to: 56 },
          { type: 'reachedHome', player: 0, token: 0 },
        ],
        vsComputer,
      ),
    ).toMatchObject({ key: 'voice.youHome' });
    expect(ludoVoiceLine([{ type: 'reachedHome', player: 1, token: 0 }], friends)).toMatchObject({
      key: 'voice.playerHome',
      params: { name: 'Ravi' },
    });
    expect(
      ludoVoiceLine(
        [
          { type: 'rolled', player: 0, value: 6 },
          { type: 'forfeited', player: 0 },
          { type: 'turnChanged', player: 1 },
        ],
        vsComputer,
      ),
    ).toMatchObject({ key: 'voice.threeSixes' });
  });

  it('says nothing for a plain move that keeps the turn', () => {
    expect(
      ludoVoiceLine(
        [
          { type: 'rolled', player: 0, value: 6 },
          { type: 'moved', player: 0, token: 0, from: 3, to: 9 },
        ],
        vsComputer,
      ),
    ).toBeNull();
  });
});
