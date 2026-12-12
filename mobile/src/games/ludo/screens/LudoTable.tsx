import React, { useState, type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { IconButton } from '../../../core/design/IconButton';
import { Screen } from '../../../core/design/Screen';
import { colors, radii, spacing, typography } from '../../../core/design/tokens';
import { settingToggled } from '../../../features/settings/settingsSlice';
import { isWideWindow, sidePanelWidth } from '../../core/tableLayout';
import { Dice, type DiceProps } from '../board/Dice';
import { LudoBoard, type LudoBoardProps } from '../board/LudoBoard';
import { PlayerChip, type ChipPlayer } from '../board/PlayerChip';
import { useMotion } from '../../../core/design/motion';

export interface TablePlayer extends ChipPlayer {
  /** Board seat (0..3), which decides the corner the player sits at. */
  readonly seat: number;
}

export interface LudoTableProps {
  readonly players: readonly TablePlayer[];
  readonly current: number | null;
  readonly turnLabel: string;
  readonly board: Omit<LudoBoardProps, 'size'>;
  readonly dice: DiceProps;
  /** Big moment just now ("Token cut!"), re-animated whenever `noticeKey` changes. */
  readonly notice: string | null;
  readonly noticeKey: unknown;
  readonly instruction: string;
  readonly warning?: string | null;
  readonly leaveLabel: string;
  readonly soundLabel: string;
  readonly onLeave: () => void;
  readonly accent: string;
  /** Table colour behind the board (board look). */
  readonly table?: string;
  /** Extra button next to the sound toggle (online reactions). */
  readonly extraAction?: ReactNode;
  /** Drawn over the board (reaction bubbles). */
  readonly overlay?: ReactNode;
}

/** Height of a row of player chips above or below the board, and the gap around it. */
const CHIP_ROW_HEIGHT = 56;
const STAGE_GAP = 6;

/** Screen corner of a seat's yard: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left. */
export function cornerOf(seat: number, viewerSeat: number | undefined): number {
  return viewerSeat === undefined ? seat : (((seat - viewerSeat - 1) % 4) + 4) % 4;
}

/**
 * The shared game table for offline and online Ludo, laid out like a real table: each player sits
 * right at the corner of their yard, the board takes all the room left, and the big dice waits at
 * the bottom where the thumb rests (BRD UX). On tall phones the board and its players stay together
 * in the middle instead of drifting apart. In a window wider than tall (split screen, a tablet held
 * sideways) the board stays a full square on the left and the players, message and dice move to
 * a panel on the right.
 */
export function LudoTable(props: LudoTableProps) {
  const dispatch = useAppDispatch();
  const motion = useMotion();
  const sound = useAppSelector(state => state.settings.sound);
  const win = useWindowDimensions();
  const wide = isWideWindow(win.width, win.height);
  const [area, setArea] = useState({ width: 0, height: 0 });
  // Tall layout: the stage holds a chip row above and below the board.
  const boardSize = Math.floor(
    wide
      ? Math.min(area.width, area.height)
      : Math.min(area.width, area.height - 2 * (CHIP_ROW_HEIGHT + STAGE_GAP)),
  );
  const onArea = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea({ width, height });
  };

  const seated = props.players.map((player, index) => ({
    player,
    index,
    corner: cornerOf(player.seat, props.board.viewerSeat),
  }));
  const at = (corner: number) => seated.find(s => s.corner === corner);
  const chip = (corner: number) => {
    const entry = at(corner);
    if (!entry) {
      return <View style={styles.emptyChip} />;
    }
    return (
      <PlayerChip
        player={entry.player}
        active={entry.index === props.current}
        mirrored={corner === 1 || corner === 2}
        turnLabel={props.turnLabel}
      />
    );
  };

  const warning = props.warning ? (
    <Text style={styles.warning} numberOfLines={2}>
      {props.warning}
    </Text>
  ) : null;
  const board = (
    <View style={styles.boardArea} onLayout={onArea}>
      {boardSize > 0 ? (
        <View style={{ width: boardSize, height: boardSize }}>
          <LudoBoard {...props.board} size={boardSize} />
          {props.overlay}
        </View>
      ) : null}
    </View>
  );
  const controls = (
    <View style={styles.bottom}>
      <IconButton icon="🏠" label={props.leaveLabel} onPress={props.onLeave} testID="leave-game" />
      <View style={[styles.message, { borderColor: props.accent }]}>
        {props.notice ? (
          // The animation moves a wrapper, never the text itself: scaling text while it is laid
          // out garbled Hindi on some phones (owner's screenshot, 2026-12-12).
          <Animated.View key={String(props.noticeKey)} entering={motion(FadeInUp.duration(260))}>
            <Text style={styles.notice} numberOfLines={1} adjustsFontSizeToFit>
              {props.notice}
            </Text>
          </Animated.View>
        ) : null}
        <Text style={styles.instruction} numberOfLines={2}>
          {props.instruction}
        </Text>
      </View>
      {props.extraAction}
      <IconButton
        icon={sound ? '🔊' : '🔇'}
        label={props.soundLabel}
        onPress={() => dispatch(settingToggled('sound'))}
        testID="toggle-sound"
      />
    </View>
  );

  if (wide) {
    return (
      <Screen scroll={false} background={props.table}>
        <View style={styles.wide}>
          {board}
          <View style={[styles.side, { width: sidePanelWidth(win.width) }]}>
            {warning}
            <View style={styles.cornerRow}>
              {chip(0)}
              {chip(1)}
            </View>
            <View style={styles.cornerRow}>
              {chip(3)}
              {chip(2)}
            </View>
            {controls}
            <Dice {...props.dice} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll={false} background={props.table}>
      <View style={styles.container}>
        {warning}
        <View style={styles.stage} onLayout={onArea}>
          {boardSize > 0 ? (
            <View style={[styles.group, { width: boardSize }]}>
              <View style={styles.chipRow}>
                {chip(0)}
                {chip(1)}
              </View>
              <View style={{ width: boardSize, height: boardSize }}>
                <LudoBoard {...props.board} size={boardSize} />
                {props.overlay}
              </View>
              <View style={styles.chipRow}>
                {chip(3)}
                {chip(2)}
              </View>
            </View>
          ) : null}
        </View>
        {controls}
        <Dice {...props.dice} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', gap: spacing.xs + 2, padding: spacing.s },
  wide: { flex: 1, flexDirection: 'row', gap: spacing.m, padding: spacing.s },
  side: { justifyContent: 'center', alignItems: 'center', gap: spacing.s },
  bottom: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  warning: { ...typography.caption, color: colors.danger, textAlign: 'center' },
  cornerRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 54,
  },
  stage: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  group: { gap: STAGE_GAP },
  chipRow: {
    height: CHIP_ROW_HEIGHT,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emptyChip: { width: 1 },
  boardArea: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  message: {
    flex: 1,
    minHeight: 52,
    justifyContent: 'center',
    borderWidth: 3,
    borderRadius: radii.m,
    paddingVertical: 2,
    paddingHorizontal: spacing.s,
    backgroundColor: colors.surface,
  },
  notice: {
    ...typography.heading,
    fontSize: 19,
    lineHeight: 27,
    color: colors.primary,
    textAlign: 'center',
  },
  instruction: {
    ...typography.body,
    fontSize: 16,
    lineHeight: 23,
    color: colors.ink,
    textAlign: 'center',
  },
});
