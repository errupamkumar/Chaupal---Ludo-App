import type { VoiceContext } from '../../ludo/match/voiceLines';
import { snakesVoiceLine } from './voiceLines';

const vsComputer: VoiceContext = {
  controllers: ['human', 'bot'],
  mode: 'computer',
  name: p => `P${p}`,
};
const friends: VoiceContext = {
  controllers: ['human', 'human'],
  mode: 'local',
  name: p => ['Asha', 'Ravi'][p] ?? '?',
};

describe('FR-02 spoken game moments (Snakes & Ladders)', () => {
  it('cheers a ladder and commiserates a snake, for people only', () => {
    expect(
      snakesVoiceLine([{ type: 'climbed', player: 0, from: 4, to: 14 }], vsComputer, 1000),
    ).toEqual({ key: 'voice.ladder', delayMs: 800 });
    expect(
      snakesVoiceLine([{ type: 'bitten', player: 1, from: 16, to: 6 }], friends, 900),
    ).toMatchObject({ key: 'voice.playerSnake', params: { name: 'Ravi' } });
    expect(
      snakesVoiceLine(
        [
          { type: 'bitten', player: 1, from: 16, to: 6 },
          { type: 'turnChanged', player: 0 },
        ],
        vsComputer,
        900,
      ),
    ).toEqual({ key: 'voice.yourTurn', delayMs: 1050 });
  });

  it("announces the next person's turn and stays quiet for the computer", () => {
    expect(snakesVoiceLine([{ type: 'turnChanged', player: 1 }], friends, 500)).toMatchObject({
      key: 'voice.turnOf',
      params: { name: 'Ravi' },
    });
    expect(snakesVoiceLine([{ type: 'turnChanged', player: 1 }], vsComputer, 500)).toBeNull();
    expect(snakesVoiceLine([{ type: 'rolled', player: 0, value: 3 }], vsComputer, 500)).toBeNull();
  });
});
