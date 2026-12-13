import React, { type ReactNode } from 'react';
import { GameTable, type TableSeat } from '../../core/GameTable';
import { cornerOf } from '../board/boardView';
import type { DiceProps } from '../board/Dice';
import type { SeatColor } from '../board/geometry';
import { LudoBoard, type LudoBoardProps } from '../board/LudoBoard';
import { HOME } from '../engine/types';

export { cornerOf } from '../board/boardView';

export interface TablePlayer {
  readonly name: string;
  /** Emoji face: you, a computer player, a friend. */
  readonly avatar: string;
  readonly color: SeatColor;
  /** Board seat (0..3), which decides the corner the player sits at. */
  readonly seat: number;
  readonly tokens: readonly number[];
  /** Small extra line in the dock, e.g. the partner in Team Up. */
  readonly tag?: string;
}

export interface LudoTableProps {
  readonly players: readonly TablePlayer[];
  readonly current: number | null;
  readonly turnLabel: string;
  /** The top bar's title: game and mode ("Ludo · vs Computer"). */
  readonly title?: string;
  readonly board: Omit<LudoBoardProps, 'size'>;
  /** The dice of the player whose turn it is; the docks keep everyone's last roll. */
  readonly dice: DiceProps;
  /** Big moment just now ("Token cut!"), shown over the board whenever `noticeKey` changes. */
  readonly notice: string | null;
  readonly noticeKey: unknown;
  readonly instruction: string;
  readonly warning?: string | null;
  readonly leaveLabel: string;
  readonly soundLabel: string;
  readonly onLeave: () => void;
  /** First turns only: "Tap here to roll" under the dice that may be rolled. */
  readonly rollHint?: string | null;
  /** Extra button next to the sound toggle (online reactions). */
  readonly extraAction?: ReactNode;
  /** Drawn over the board (reaction bubbles). */
  readonly overlay?: ReactNode;
}

/**
 * The Ludo table for offline and online play (redesign round 2): the shared evening-sky table with
 * each player's dice dock at the corner of their home and the Ludo board across the middle.
 */
export function LudoTable(props: LudoTableProps) {
  const viewerSeat = props.board.viewerSeat;
  const me = Math.max(
    0,
    props.players.findIndex(p => p.seat === viewerSeat),
  );
  const seats: TableSeat[] = props.players.map((player, index) => {
    const home = player.tokens.filter(p => p === HOME).length;
    return {
      index,
      corner: cornerOf(player.seat, viewerSeat),
      player: {
        name: player.name,
        avatar: player.avatar,
        color: player.color,
        detail: `🏠 ${home}/${player.tokens.length}`,
        tag: player.tag,
      },
      label: `${player.name}, ${home}/${player.tokens.length}`,
    };
  });
  return (
    <GameTable
      seats={seats}
      me={me}
      current={props.current}
      turnLabel={props.turnLabel}
      title={props.title}
      renderBoard={size => <LudoBoard {...props.board} size={size} />}
      dice={props.dice}
      notice={props.notice}
      noticeKey={props.noticeKey}
      instruction={props.instruction}
      warning={props.warning}
      leaveLabel={props.leaveLabel}
      soundLabel={props.soundLabel}
      onLeave={props.onLeave}
      rollHint={props.rollHint}
      extraAction={props.extraAction}
      overlay={props.overlay}
    />
  );
}
