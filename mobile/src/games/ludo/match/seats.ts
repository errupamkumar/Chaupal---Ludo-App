/** Seat colours and outcomes as the phone owner sees them (pure helpers for the screens). */
import { SEAT_COLORS, type SeatColor } from '../board/geometry';
import { winningTeam } from '../engine/ludo';
import type { LudoState } from '../engine/types';

/** Seat colours after the colour choice on the setup screen (index = seat). */
export function rotatedColors(offset: number): SeatColor[] {
  return [0, 1, 2, 3].map(seat => SEAT_COLORS[(seat + offset) % 4] ?? 'red');
}

/** Whether the phone owner (player 0) won, alone or with their Team Up partner. */
export function ownerWon(game: LudoState, ranking: readonly number[]): boolean {
  const team = winningTeam(game);
  return team ? team.includes(0) : ranking[0] === 0;
}
