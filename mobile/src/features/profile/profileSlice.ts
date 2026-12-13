/**
 * The player's own profile on this phone: name, avatar, offline statistics and level. Online coins
 * and the weekly leaderboard live on the server (FR-10, FR-14); offline matches only earn the local
 * level, so nothing the device reports can mint currency (CR-8, anti-cheat).
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { AVATARS, cleanName, isSeatPlayer } from '../../games/core/players';
import { restoreLastSetup, type LastSetup } from '../setup/lastSetup';

export type GameId = 'ludo' | 'snakes';

export interface GameStats {
  readonly played: number;
  readonly won: number;
}

export interface ProfileState {
  readonly name: string;
  readonly avatar: string;
  readonly stats: Readonly<Record<GameId, GameStats>>;
  readonly xp: number;
  /** Seed of the last recorded match, so a finished match is never counted twice. */
  readonly lastRecorded: string | null;
  /** Names last typed for the friends at seats 2, 3 and 4 (pass-and-play), offered next time. */
  readonly friendNames: readonly string[];
  /** The choices of the last game set up here, for Home's "Play again" (null before the first). */
  readonly lastSetup: LastSetup | null;
  /** The day (YYYY-MM-DD, phone time) the welcome last showed: the first one each day stays longer. */
  readonly lastWelcomeDay: string | null;
}

/** Friends remembered for pass-and-play (seats 2–4). */
export const MAX_FRIEND_NAMES = 3;

export const initialProfile: ProfileState = {
  name: '',
  avatar: AVATARS[0] ?? '🙂',
  stats: { ludo: { played: 0, won: 0 }, snakes: { played: 0, won: 0 } },
  xp: 0,
  lastRecorded: null,
  friendNames: [],
  lastSetup: null,
  lastWelcomeDay: null,
};

/** XP for finishing a match, by outcome (UX tunables; levels are cosmetic). */
export const XP = { win: 30, finish: 10 } as const;
const XP_PER_LEVEL_STEP = 100;

export interface MatchRecord {
  readonly game: GameId;
  /** Identifies the match (its seed), so recording is idempotent. */
  readonly matchKey: string;
  readonly won: boolean;
}

const profileSlice = createSlice({
  name: 'profile',
  initialState: initialProfile,
  reducers: {
    profileEdited(state, action: PayloadAction<{ name: string; avatar: string }>) {
      const name = cleanName(action.payload.name);
      const avatar = AVATARS.includes(action.payload.avatar) ? action.payload.avatar : state.avatar;
      return { ...state, name, avatar };
    },
    /** Remembers the friends' names typed for a pass-and-play game (empty ones keep the old name). */
    friendNamesRemembered(state, action: PayloadAction<readonly string[]>) {
      const typed = action.payload.slice(0, MAX_FRIEND_NAMES).map(cleanName);
      const friendNames = Array.from(
        { length: Math.max(typed.length, state.friendNames.length) },
        (_, i) => typed[i] || state.friendNames[i] || '',
      );
      return { ...state, friendNames };
    },
    /** Remembers what was picked for the game just started, so Home can offer it again. */
    lastSetupRemembered(state, action: PayloadAction<LastSetup>) {
      return { ...state, lastSetup: restoreLastSetup(action.payload) ?? state.lastSetup };
    },
    welcomeShown(state, action: PayloadAction<string>) {
      return { ...state, lastWelcomeDay: action.payload };
    },
    matchRecorded(state, action: PayloadAction<MatchRecord>) {
      const { game, matchKey, won } = action.payload;
      if (state.lastRecorded === matchKey) {
        return state;
      }
      const before = state.stats[game];
      return {
        ...state,
        stats: {
          ...state.stats,
          [game]: { played: before.played + 1, won: before.won + (won ? 1 : 0) },
        },
        xp: state.xp + (won ? XP.win : XP.finish),
        lastRecorded: matchKey,
      };
    },
  },
});

export const {
  profileEdited,
  friendNamesRemembered,
  lastSetupRemembered,
  matchRecorded,
  welcomeShown,
} = profileSlice.actions;
export const profileReducer = profileSlice.reducer;

/** Level for an XP total: level n needs 100·(1 + 2 + … + (n−1)) XP. */
export function levelOf(xp: number): number {
  return Math.floor((1 + Math.sqrt(1 + (8 * Math.max(0, xp)) / XP_PER_LEVEL_STEP)) / 2);
}

/** XP at which `level` starts. */
export function xpForLevel(level: number): number {
  return (XP_PER_LEVEL_STEP * (level - 1) * level) / 2;
}

/** Progress (0..1) from the current level to the next. */
export function levelProgress(xp: number): number {
  const level = levelOf(xp);
  const start = xpForLevel(level);
  return (xp - start) / (xpForLevel(level + 1) - start);
}

/** A saved profile, or the default when it is missing or damaged. */
export function restoreProfile(saved: unknown): ProfileState {
  if (typeof saved !== 'object' || saved === null) {
    return initialProfile;
  }
  const p = saved as Partial<ProfileState>;
  const stats = (game: GameId): GameStats => {
    const s = p.stats?.[game];
    return s && Number.isInteger(s.played) && Number.isInteger(s.won) && s.won <= s.played
      ? { played: s.played, won: s.won }
      : { played: 0, won: 0 };
  };
  const seat = { controller: 'human', name: p.name ?? '', avatar: p.avatar ?? '' };
  return {
    name: isSeatPlayer(seat) ? seat.name : '',
    avatar: AVATARS.includes(p.avatar ?? '') ? (p.avatar as string) : initialProfile.avatar,
    stats: { ludo: stats('ludo'), snakes: stats('snakes') },
    xp: Number.isInteger(p.xp) && (p.xp as number) >= 0 ? (p.xp as number) : 0,
    lastRecorded: typeof p.lastRecorded === 'string' ? p.lastRecorded : null,
    friendNames: Array.isArray(p.friendNames)
      ? p.friendNames
          .slice(0, MAX_FRIEND_NAMES)
          .map(n => (typeof n === 'string' ? cleanName(n) : ''))
      : [],
    lastSetup: restoreLastSetup(p.lastSetup),
    lastWelcomeDay:
      typeof p.lastWelcomeDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.lastWelcomeDay)
        ? p.lastWelcomeDay
        : null,
  };
}
