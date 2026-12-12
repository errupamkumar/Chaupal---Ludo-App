/**
 * The online match as the server reports it (FR-07, FR-08, CR-8). The client never decides
 * outcomes: it shows the server's state and sends moves with the sequence number it last saw.
 * Quick matches start from a queue; private rooms from a code. Ludo and Snakes & Ladders share the
 * same protocol; the game's state is kept in the field for its game.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ConnectionStatus, Envelope } from '../../core/network/matchSocket';
import type { LudoConfig, LudoEvent, LudoMove, LudoState } from '../../games/ludo/engine/types';
import { latestRoll, type LastRoll } from '../../games/ludo/match/status';
import type { SnakesEvent, SnakesState } from '../../games/snakes/engine/types';

/** Server state without the RNG: the seed stays on the server until the match ends. */
export type PublicLudoState = Omit<LudoState, 'rng'>;
export type PublicSnakesState = Omit<SnakesState, 'rng'>;

export type OnlineGameId = 'ludo' | 'snakes';
export type OnlinePhase = 'idle' | 'connecting' | 'queued' | 'waiting' | 'playing' | 'over';

/** Who sits at a seat, as the server shows it to everyone. */
export interface OnlineSeat {
  readonly name: string;
  readonly avatar: string;
  /** Played by the server's computer (quick-match fill), always disclosed. */
  readonly bot: boolean;
  readonly left: boolean;
  readonly connected: boolean;
}

export interface QueueStatus {
  readonly preset: string;
  readonly waiting: number;
  readonly capacity: number;
  readonly botFillSeconds: number;
}

export interface Reaction {
  readonly id: number;
  readonly seat: number;
  readonly emote: string;
}

export interface OnlineState {
  readonly phase: OnlinePhase;
  readonly connection: ConnectionStatus | 'idle';
  readonly code: string | null;
  /** The code we asked to join; until a match is ours, only its updates are accepted. */
  readonly joinCode: string | null;
  /** The quick-match table we asked for; until a match is ours, its start is accepted. */
  readonly queuePreset: string | null;
  readonly queue: QueueStatus | null;
  readonly matchId: string | null;
  readonly gameId: OnlineGameId | null;
  readonly you: number | null;
  readonly seq: number | null;
  readonly players: number;
  readonly capacity: number;
  readonly seats: readonly OnlineSeat[];
  /** Ludo state (gameId 'ludo'). */
  readonly game: PublicLudoState | null;
  /** Snakes & Ladders state (gameId 'snakes'). */
  readonly snakes: PublicSnakesState | null;
  readonly legal: readonly LudoMove[];
  readonly lastEvents: readonly LudoEvent[];
  readonly snakesEvents: readonly SnakesEvent[];
  readonly lastRoll: LastRoll | null;
  readonly outcome: string | null;
  readonly reactions: readonly Reaction[];
  /** Server error code (ROOM_NOT_FOUND, …) or OFFLINE. */
  readonly error: string | null;
}

export const initialOnline: OnlineState = {
  phase: 'idle',
  connection: 'idle',
  code: null,
  joinCode: null,
  queuePreset: null,
  queue: null,
  matchId: null,
  gameId: null,
  you: null,
  seq: null,
  players: 0,
  capacity: 0,
  seats: [],
  game: null,
  snakes: null,
  legal: [],
  lastEvents: [],
  snakesEvents: [],
  lastRoll: null,
  outcome: null,
  reactions: [],
  error: null,
};

interface UpdatePayload {
  matchId: string;
  code?: string;
  game?: OnlineGameId;
  you: number;
  seq: number;
  players: number;
  capacity: number;
  seats?: OnlineSeat[];
  state?: PublicLudoState | PublicSnakesState;
  events?: (LudoEvent | SnakesEvent)[];
  legal?: LudoMove[];
  over?: boolean;
  outcome?: string;
}

/** Errors that only mean "you were a moment late"; the next update fixes the screen. */
const SILENT_ERRORS = ['STALE_SEQ', 'RATE_LIMITED'];
const MAX_REACTIONS = 6;

/**
 * Whether a server update belongs to the match we are in. Before we have a match, only the room we
 * created ("room.created"), the room whose code we asked to join, or (while queued) the quick match
 * the server started for us is accepted, so a late update from a match we left cannot pull us back
 * in. Older updates are ignored.
 */
function isRelevant(state: OnlineState, update: UpdatePayload, type: string): boolean {
  if (state.phase === 'idle') {
    return false;
  }
  if (state.matchId === null) {
    return (
      type === 'room.created' ||
      (state.joinCode !== null && update.code === state.joinCode) ||
      (state.queuePreset !== null && update.state !== undefined && !update.code)
    );
  }
  if (update.matchId !== state.matchId) {
    return false;
  }
  return state.seq === null || update.seq >= state.seq;
}

function applyUpdate(state: OnlineState, update: UpdatePayload, type: string): OnlineState {
  if (!isRelevant(state, update, type)) {
    return state;
  }
  const started = update.state !== undefined;
  const gameId: OnlineGameId = update.game ?? state.gameId ?? 'ludo';
  const events = update.events ?? [];
  const ludo = gameId === 'ludo';
  return {
    ...state,
    phase: !started ? 'waiting' : update.over ? 'over' : 'playing',
    code: update.code || state.code,
    queue: null,
    matchId: update.matchId,
    gameId,
    you: update.you,
    seq: update.seq,
    players: update.players,
    capacity: update.capacity,
    seats: update.seats ?? state.seats,
    game: ludo ? (update.state as PublicLudoState | undefined) ?? state.game : null,
    snakes: ludo ? null : (update.state as PublicSnakesState | undefined) ?? state.snakes,
    legal: update.legal ?? [],
    lastEvents: ludo ? (events as LudoEvent[]) : [],
    snakesEvents: ludo ? [] : (events as SnakesEvent[]),
    lastRoll: latestRoll(events as LudoEvent[], state.lastRoll),
    outcome: update.outcome ?? state.outcome,
    error: null,
  };
}

const onlineSlice = createSlice({
  name: 'online',
  initialState: initialOnline,
  reducers: {
    onlineStarted(
      state,
      action: PayloadAction<{ joinCode?: string; queuePreset?: string } | undefined>,
    ) {
      return {
        ...initialOnline,
        connection: state.connection,
        phase: action.payload?.queuePreset ? 'queued' : 'connecting',
        joinCode: action.payload?.joinCode ?? null,
        queuePreset: action.payload?.queuePreset ?? null,
      };
    },
    connectionChanged(state, action: PayloadAction<ConnectionStatus>) {
      state.connection = action.payload;
    },
    serverMessageReceived(state, action: PayloadAction<Envelope>) {
      const message = action.payload;
      const payload = message.payload as Record<string, unknown>;
      switch (message.type) {
        case 'room.created':
        case 'match.update':
          return applyUpdate(state, payload as unknown as UpdatePayload, message.type);
        case 'queue.waiting':
          return state.phase === 'queued' && payload.preset === state.queuePreset
            ? { ...state, queue: payload as unknown as QueueStatus, error: null }
            : state;
        case 'match.reaction': {
          if (message.matchId !== state.matchId || typeof payload.emote !== 'string') {
            return state;
          }
          const last = state.reactions[state.reactions.length - 1];
          const reaction: Reaction = {
            id: (last?.id ?? 0) + 1,
            seat: Number(payload.seat),
            emote: payload.emote,
          };
          return { ...state, reactions: [...state.reactions, reaction].slice(-MAX_REACTIONS) };
        }
        case 'error': {
          const code = String(payload.code ?? 'UNKNOWN');
          const otherMatch = message.matchId !== undefined && message.matchId !== state.matchId;
          return SILENT_ERRORS.includes(code) || otherMatch ? state : { ...state, error: code };
        }
        default:
          return state;
      }
    },
    /** A reaction this player sent, shown at once (the server does not echo it back). */
    ownReactionShown(state, action: PayloadAction<string>) {
      if (state.you === null) {
        return state;
      }
      const last = state.reactions[state.reactions.length - 1];
      const reaction: Reaction = {
        id: (last?.id ?? 0) + 1,
        seat: state.you,
        emote: action.payload,
      };
      return { ...state, reactions: [...state.reactions, reaction].slice(-MAX_REACTIONS) };
    },
    onlineFailed(state, action: PayloadAction<string>) {
      state.error = action.payload;
      state.phase = state.matchId ? state.phase : 'idle';
    },
    onlineLeft() {
      return initialOnline;
    },
  },
});

export const {
  onlineStarted,
  connectionChanged,
  serverMessageReceived,
  ownReactionShown,
  onlineFailed,
  onlineLeft,
} = onlineSlice.actions;
export const onlineReducer = onlineSlice.reducer;

/** Whether it is this player's turn to act. */
export function myTurn(online: OnlineState): boolean {
  return online.phase === 'playing' && online.legal.length > 0;
}

/** Tokens this player may move now. */
export function myMovableTokens(online: OnlineState): number[] {
  return online.legal.flatMap(move => (move.type === 'move' ? [move.token] : []));
}

export function canRoll(online: OnlineState): boolean {
  return online.legal.some(move => move.type === 'roll');
}

/** House rules for online rooms created with a code (FR-07). */
export type OnlineRoomConfig = LudoConfig;
