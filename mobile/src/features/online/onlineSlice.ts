/**
 * The online match as the server reports it (FR-07, CR-8). The client never decides outcomes: it
 * shows the server's state and sends moves with the sequence number it last saw.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ConnectionStatus, Envelope } from '../../core/network/matchSocket';
import type { LudoConfig, LudoEvent, LudoMove, LudoState } from '../../games/ludo/engine/types';
import { latestRoll, type LastRoll } from '../../games/ludo/match/status';

/** Server state without the RNG: the seed stays on the server until the match ends. */
export type PublicLudoState = Omit<LudoState, 'rng'>;

export type OnlinePhase = 'idle' | 'connecting' | 'waiting' | 'playing' | 'over';

export interface OnlineState {
  readonly phase: OnlinePhase;
  readonly connection: ConnectionStatus | 'idle';
  readonly code: string | null;
  /** The code we asked to join; until a match is ours, only its updates are accepted. */
  readonly joinCode: string | null;
  readonly matchId: string | null;
  readonly you: number | null;
  readonly seq: number | null;
  readonly players: number;
  readonly capacity: number;
  readonly game: PublicLudoState | null;
  readonly legal: readonly LudoMove[];
  readonly lastEvents: readonly LudoEvent[];
  readonly lastRoll: LastRoll | null;
  /** Server error code (ROOM_NOT_FOUND, …) or OFFLINE. */
  readonly error: string | null;
}

export const initialOnline: OnlineState = {
  phase: 'idle',
  connection: 'idle',
  code: null,
  joinCode: null,
  matchId: null,
  you: null,
  seq: null,
  players: 0,
  capacity: 0,
  game: null,
  legal: [],
  lastEvents: [],
  lastRoll: null,
  error: null,
};

interface UpdatePayload {
  matchId: string;
  code?: string;
  you: number;
  seq: number;
  players: number;
  capacity: number;
  state?: PublicLudoState;
  events?: LudoEvent[];
  legal?: LudoMove[];
  over?: boolean;
}

/** Errors that only mean "you were a moment late"; the next update fixes the screen. */
const SILENT_ERRORS = ['STALE_SEQ', 'RATE_LIMITED'];

/**
 * Whether a server update belongs to the match we are in. Before we have a match, only the room we
 * created ("room.created") or the room whose code we asked to join is accepted, so a late update
 * from a match we left cannot pull us back in. Older updates are ignored.
 */
function isRelevant(state: OnlineState, update: UpdatePayload, type: string): boolean {
  if (state.phase === 'idle') {
    return false;
  }
  if (state.matchId === null) {
    return type === 'room.created' || (state.joinCode !== null && update.code === state.joinCode);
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
  return {
    ...state,
    phase: !started ? 'waiting' : update.over ? 'over' : 'playing',
    code: update.code ?? state.code,
    matchId: update.matchId,
    you: update.you,
    seq: update.seq,
    players: update.players,
    capacity: update.capacity,
    game: update.state ?? state.game,
    legal: update.legal ?? [],
    lastEvents: update.events ?? [],
    lastRoll: latestRoll(update.events ?? [], state.lastRoll),
    error: null,
  };
}

const onlineSlice = createSlice({
  name: 'online',
  initialState: initialOnline,
  reducers: {
    onlineStarted(state, action: PayloadAction<{ joinCode?: string } | undefined>) {
      return {
        ...initialOnline,
        connection: state.connection,
        phase: 'connecting',
        joinCode: action.payload?.joinCode ?? null,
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
        case 'error': {
          const code = String(payload.code ?? 'UNKNOWN');
          const otherMatch = message.matchId !== undefined && message.matchId !== state.matchId;
          return SILENT_ERRORS.includes(code) || otherMatch ? state : { ...state, error: code };
        }
        default:
          return state;
      }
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

export const { onlineStarted, connectionChanged, serverMessageReceived, onlineFailed, onlineLeft } =
  onlineSlice.actions;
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

/** House rules for online rooms: Quick 1-v-1 (M1). Configurable rooms arrive with FR-23. */
export type OnlineRoomConfig = LudoConfig;
