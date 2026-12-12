/**
 * What Snakes & Ladders says out loud after a roll (same rules as Ludo's voice lines): a ladder or
 * a snake for a person playing, then whose turn it is. Computer-only moments stay quiet.
 */
import { turnLine, type VoiceContext, type VoiceLine } from '../../ludo/match/voiceLines';
import type { SnakesEvent } from '../engine/types';

/** `settleMs`: when the token has finished moving (walk, then ladder or snake). */
export function snakesVoiceLine(
  events: readonly SnakesEvent[],
  ctx: VoiceContext,
  settleMs: number,
): VoiceLine | null {
  const human = (player: number) => ctx.controllers[player] === 'human';
  const local = ctx.mode === 'local';
  const at = Math.max(0, settleMs - 200);
  for (const event of events) {
    if ((event.type === 'climbed' || event.type === 'bitten') && human(event.player)) {
      const ladder = event.type === 'climbed';
      return local
        ? {
            key: ladder ? 'voice.playerLadder' : 'voice.playerSnake',
            params: { name: ctx.name(event.player) },
            delayMs: at,
          }
        : { key: ladder ? 'voice.ladder' : 'voice.snake', delayMs: at };
    }
  }
  const turn = [...events].reverse().find(event => event.type === 'turnChanged');
  return turn?.type === 'turnChanged' ? turnLine(turn.player, ctx, settleMs + 150) : null;
}
