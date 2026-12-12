import React, { useState, type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { IconButton } from '../../../core/design/IconButton';
import { Screen } from '../../../core/design/Screen';
import { colors, radii, spacing, typography, type BoardLook } from '../../../core/design/tokens';
import { settingToggled } from '../../../features/settings/settingsSlice';
import { Dice, type DiceProps } from '../../ludo/board/Dice';
import type { SeatColor } from '../../ludo/board/geometry';
import { PlayerStrip } from '../../ludo/board/PlayerStrip';
import { isWideWindow, sidePanelWidth } from '../../core/tableLayout';
import { SnakesBoard } from '../board/SnakesBoard';
import type { SnakesConfig, SnakesEvent } from '../engine/types';
import { useMotion } from '../../../core/design/motion';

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
  readonly lastEvents: readonly SnakesEvent[];
  readonly look: BoardLook;
  readonly dice: DiceProps;
  readonly notice: string | null;
  readonly noticeKey: unknown;
  /** Delay before the notice appears, so it lands with the token. */
  readonly noticeDelayMs: number;
  readonly instruction: string;
  readonly warning?: string | null;
  readonly labels: { leave: string; sound: string; turn: string; start: string };
  readonly onLeave: () => void;
  /** Extra button next to the sound toggle (online reactions). */
  readonly extraAction?: ReactNode;
  /** Drawn over the board (reaction bubbles). */
  readonly overlay?: ReactNode;
}

/**
 * The Snakes & Ladders table, shared by offline and online play. In a window wider than tall
 * (split screen, a tablet held sideways) the board sits on the left and the rest on the right.
 */
export function SnakesTable(props: SnakesTableProps) {
  const dispatch = useAppDispatch();
  const motion = useMotion();
  const sound = useAppSelector(state => state.settings.sound);
  const { width, height } = useWindowDimensions();
  const wide = isWideWindow(width, height);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const onArea = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setArea({ width: w, height: h });
  };
  // Room for the player strip (~110), message (~70), dice (~130) and system bars on 5-inch phones.
  const boardSize = wide
    ? Math.floor(Math.min(area.width, area.height))
    : Math.min(width - 2 * spacing.m, height - 380);
  const currentColor = colors.seat[props.players[props.current ?? 0]?.color ?? 'red'];

  const strip = (
    <View style={styles.strip}>
      <PlayerStrip
        players={props.players.map(p => ({
          name: p.name,
          avatar: p.avatar,
          color: p.color,
          tokens: [],
          detail: `📍 ${p.square}`,
          tag: p.tag,
        }))}
        current={props.current}
        turnLabel={props.labels.turn}
      />
    </View>
  );
  const warning = props.warning ? <Text style={styles.warning}>{props.warning}</Text> : null;
  const board =
    boardSize > 0 ? (
      <View>
        <SnakesBoard
          config={props.config}
          positions={props.positions}
          colors={props.players.map(p => p.color)}
          lastEvents={props.lastEvents}
          size={boardSize}
          look={props.look}
          startLabel={props.labels.start}
        />
        {props.overlay}
      </View>
    ) : null;
  const controls = (
    <View style={styles.bottom}>
      <IconButton
        icon="🏠"
        label={props.labels.leave}
        onPress={props.onLeave}
        testID="leave-game"
      />
      <View style={[styles.message, { borderColor: currentColor }]}>
        {props.notice ? (
          // The animation moves a wrapper, never the text itself (scaled Hindi text garbled on some
          // phones).
          <Animated.View
            key={String(props.noticeKey)}
            entering={motion(FadeInUp.delay(props.noticeDelayMs).duration(260))}
          >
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
        label={props.labels.sound}
        onPress={() => dispatch(settingToggled('sound'))}
        testID="toggle-sound"
      />
    </View>
  );

  if (wide) {
    return (
      <Screen scroll={false} background={props.look.table}>
        <View style={styles.wide}>
          <View style={styles.boardArea} onLayout={onArea}>
            {board}
          </View>
          <View style={[styles.side, { width: sidePanelWidth(width) }]}>
            {strip}
            {warning}
            {controls}
            <Dice {...props.dice} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll={false} background={props.look.table}>
      <View style={styles.container}>
        {strip}
        {warning}
        {board}
        {controls}
        <Dice {...props.dice} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', gap: spacing.s, padding: spacing.m },
  wide: { flex: 1, flexDirection: 'row', gap: spacing.m, padding: spacing.s },
  boardArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  side: { justifyContent: 'center', alignItems: 'center', gap: spacing.s },
  strip: { alignSelf: 'stretch' },
  warning: { ...typography.caption, color: colors.danger, textAlign: 'center' },
  bottom: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  message: {
    flex: 1,
    minHeight: 60,
    justifyContent: 'center',
    borderWidth: 3,
    borderRadius: radii.m,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.s,
    backgroundColor: colors.surface,
  },
  notice: { ...typography.heading, color: colors.primary, textAlign: 'center' },
  instruction: { ...typography.body, color: colors.ink, textAlign: 'center' },
});
