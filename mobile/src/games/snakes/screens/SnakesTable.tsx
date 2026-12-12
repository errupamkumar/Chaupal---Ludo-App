import React, { type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { IconButton } from '../../../core/design/IconButton';
import { Screen } from '../../../core/design/Screen';
import { colors, radii, spacing, typography, type BoardLook } from '../../../core/design/tokens';
import { settingToggled } from '../../../features/settings/settingsSlice';
import { Dice, type DiceProps } from '../../ludo/board/Dice';
import type { SeatColor } from '../../ludo/board/geometry';
import { PlayerStrip } from '../../ludo/board/PlayerStrip';
import { SnakesBoard } from '../board/SnakesBoard';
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

/** The Snakes & Ladders table, shared by offline and online play. */
export function SnakesTable(props: SnakesTableProps) {
  const dispatch = useAppDispatch();
  const sound = useAppSelector(state => state.settings.sound);
  const { width, height } = useWindowDimensions();
  // Room for the player strip (~110), message (~70), dice (~130) and system bars on 5-inch phones.
  const boardSize = Math.min(width - 2 * spacing.m, height - 380);
  const currentColor = colors.seat[props.players[props.current ?? 0]?.color ?? 'red'];

  return (
    <Screen scroll={false} background={props.look.table}>
      <View style={styles.container}>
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
        {props.warning ? <Text style={styles.warning}>{props.warning}</Text> : null}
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
        <View style={styles.bottom}>
          <IconButton
            icon="🏠"
            label={props.labels.leave}
            onPress={props.onLeave}
            testID="leave-game"
          />
          <View style={[styles.message, { borderColor: currentColor }]}>
            {props.notice ? (
              <Animated.Text
                key={String(props.noticeKey)}
                entering={ZoomIn.delay(props.noticeDelayMs).springify().damping(12)}
                style={styles.notice}
              >
                {props.notice}
              </Animated.Text>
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
        <Dice {...props.dice} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', gap: spacing.s, padding: spacing.m },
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
