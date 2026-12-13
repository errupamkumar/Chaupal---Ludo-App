import React, { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardLook } from '../../../core/design/tokens';
import { GameTable, type TableSeat } from '../../core/GameTable';
import type { DiceProps } from '../../ludo/board/Dice';
import type { SeatColor } from '../../ludo/board/geometry';
import { snakesCorner } from '../board/geometry';
import { SNAKES_BOARD_RATIO, SnakesBoard } from '../board/SnakesBoard';
import type { SnakesConfig, SnakesEvent } from '../engine/types';

export interface SnakesTablePlayer {
  readonly name: string;
  readonly avatar: string;
  readonly color: SeatColor;
  readonly square: number;
  readonly tag?: string;
}

export interface SnakesTableProps {
  readonly config: SnakesConfig;
  readonly positions: readonly number[];
  readonly players: readonly SnakesTablePlayer[];
  readonly current: number | null;
  /** The player at this phone (big dice, bottom-left corner). */
  readonly viewer?: number;
  readonly lastEvents: readonly SnakesEvent[];
  readonly look: BoardLook;
  readonly dice: DiceProps;
  /** The top bar's title: game and mode ("Snakes & Ladders · vs Computer"). */
  readonly title?: string;
  readonly notice: string | null;
  readonly noticeKey: unknown;
  /** Delay before the notice appears, so it lands with the token. */
  readonly noticeDelayMs: number;
  readonly instruction: string;
  readonly warning?: string | null;
  readonly labels: { leave: string; sound: string; turn: string; start: string };
  readonly onLeave: () => void;
  /** First turns only: "Tap here to roll" under the dice that may be rolled. */
  readonly rollHint?: string | null;
  /** Extra button next to the sound toggle (online reactions). */
  readonly extraAction?: ReactNode;
  /** Drawn over the board (reaction bubbles). */
  readonly overlay?: ReactNode;
}

/**
 * The Snakes & Ladders table for offline and online play (redesign round 2): the same evening-sky
 * table as Ludo, with each player's dice dock in a corner showing the square they stand on (📍 42),
 * and the 10 × 10 board across the middle. Ladders and snakes pop up over the board as the token
 * lands, with their own sounds.
 */
export function SnakesTable(props: SnakesTableProps) {
  const { t } = useTranslation();
  const viewer = props.viewer ?? 0;
  const count = props.players.length;
  const seats: TableSeat[] = props.players.map((player, index) => ({
    index,
    corner: snakesCorner(index, viewer, count),
    player: {
      name: player.name,
      avatar: player.avatar,
      color: player.color,
      detail: `📍 ${player.square}`,
      tag: player.tag,
    },
    label: t('snakes.token', { name: player.name, square: player.square }),
  }));
  return (
    <GameTable
      seats={seats}
      me={viewer}
      current={props.current}
      turnLabel={props.labels.turn}
      title={props.title}
      boardRatio={SNAKES_BOARD_RATIO}
      renderBoard={size => (
        <SnakesBoard
          config={props.config}
          positions={props.positions}
          colors={props.players.map(p => p.color)}
          lastEvents={props.lastEvents}
          size={size}
          look={props.look}
          startLabel={props.labels.start}
        />
      )}
      dice={props.dice}
      notice={props.notice}
      noticeKey={props.noticeKey}
      noticeDelayMs={props.noticeDelayMs}
      instruction={props.instruction}
      warning={props.warning}
      leaveLabel={props.labels.leave}
      soundLabel={props.labels.sound}
      onLeave={props.onLeave}
      rollHint={props.rollHint}
      extraAction={props.extraAction}
      overlay={props.overlay}
    />
  );
}
