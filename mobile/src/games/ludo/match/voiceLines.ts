/**
 * What the game says out loud after a move (FR-02 voice, owner feedback 2026-12-12): at most one
 * short line per move, only for moments that matter to the people playing: their turn, a cut, a
 * token home, three sixes. Computer-only moments stay quiet. Pure, so the choice is unit-tested;
 * the screen turns the key into words and speaks them with the phone's voice.
 */
import type { PlayMode } from '../../core/players';
import type { LudoEvent } from '../engine/types';
import { HOP_MS } from './cues';
import type { Controller } from './ludoMatchSlice';

export interface VoiceLine {
  readonly key: string;
  readonly params?: Record<string, string>;
  /** Wait before speaking, so the words land with the token. */
  readonly delayMs: number;
}

export interface VoiceContext {
  readonly controllers: readonly Controller[];
  readonly mode: PlayMode;
  readonly name: (player: number) => string;
}

const SETTLE_MS = 250;

/** "Your turn" (vs computer) or "Ramesh, your turn" (friends passing the phone). */
export function turnLine(player: number, ctx: VoiceContext, delayMs = 0): VoiceLine | null {
  if (ctx.controllers[player] !== 'human') {
    return null;
  }
  return ctx.mode === 'local'
    ? { key: 'voice.turnOf', params: { name: ctx.name(player) }, delayMs }
    : { key: 'voice.yourTurn', delayMs };
}

/** The line for a batch of events from one move, or null when nothing is worth saying. */
export function ludoVoiceLine(events: readonly LudoEvent[], ctx: VoiceContext): VoiceLine | null {
  const human = (player: number) => ctx.controllers[player] === 'human';
  const local = ctx.mode === 'local';
  const moved = events.find(event => event.type === 'moved');
  const steps = moved?.type === 'moved' ? Math.min(6, Math.max(1, moved.to - moved.from)) : 0;
  const landed = steps * HOP_MS + SETTLE_MS;

  for (const event of events) {
    if (event.type === 'captured') {
      if (human(event.by)) {
        return local
          ? { key: 'voice.playerCut', params: { name: ctx.name(event.by) }, delayMs: landed }
          : { key: 'voice.youCut', delayMs: landed };
      }
      if (human(event.player)) {
        return local
          ? { key: 'voice.playerWasCut', params: { name: ctx.name(event.player) }, delayMs: landed }
          : { key: 'voice.youWereCut', delayMs: landed };
      }
    }
  }
  const home = events.find(event => event.type === 'reachedHome' && human(event.player));
  if (home?.type === 'reachedHome') {
    return local
      ? { key: 'voice.playerHome', params: { name: ctx.name(home.player) }, delayMs: landed }
      : { key: 'voice.youHome', delayMs: landed };
  }
  if (events.some(event => event.type === 'forfeited' && human(event.player))) {
    return { key: 'voice.threeSixes', delayMs: SETTLE_MS };
  }
  const turn = [...events].reverse().find(event => event.type === 'turnChanged');
  return turn?.type === 'turnChanged' ? turnLine(turn.player, ctx, landed + 150) : null;
}
