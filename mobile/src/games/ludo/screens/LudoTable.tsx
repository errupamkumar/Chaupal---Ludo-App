import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { IconButton } from '../../../core/design/IconButton';
import { Screen } from '../../../core/design/Screen';
import { colors, radii, spacing, typography } from '../../../core/design/tokens';
import { Dice, type DiceProps } from '../board/Dice';
import { LudoBoard, type LudoBoardProps } from '../board/LudoBoard';
import { PlayerStrip, type StripPlayer } from '../board/PlayerStrip';

export interface LudoTableProps {
  readonly players: readonly StripPlayer[];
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
  readonly onLeave: () => void;
  readonly accent: string;
}

/**
 * The shared game table for offline and online Ludo: players on top, the board, what just happened,
 * and the big dice at the bottom where the thumb rests.
 */
export function LudoTable(props: LudoTableProps) {
  const { width, height } = useWindowDimensions();
  // Players (~110), notice (~80), dice (~130) and system bars keep their room on 5-inch phones.
  const boardSize = Math.min(width - 2 * spacing.m, height - 360);

  return (
    <Screen scroll={false}>
      <View style={styles.container}>
        <View style={styles.top}>
          <IconButton
            icon="🏠"
            label={props.leaveLabel}
            onPress={props.onLeave}
            testID="leave-game"
          />
          <View style={styles.strip}>
            <PlayerStrip
              players={props.players}
              current={props.current}
              turnLabel={props.turnLabel}
            />
          </View>
        </View>
        {props.warning ? <Text style={styles.warning}>{props.warning}</Text> : null}
        <LudoBoard {...props.board} size={boardSize} />
        <View style={[styles.message, { borderColor: props.accent }]}>
          {props.notice ? (
            <Animated.Text
              key={String(props.noticeKey)}
              entering={ZoomIn.springify().damping(12)}
              style={styles.notice}
            >
              {props.notice}
            </Animated.Text>
          ) : null}
          <Text style={styles.instruction}>{props.instruction}</Text>
        </View>
        <Dice {...props.dice} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', gap: spacing.s, padding: spacing.m },
  top: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  strip: { flex: 1 },
  warning: { ...typography.body, color: colors.danger, textAlign: 'center' },
  message: {
    alignSelf: 'stretch',
    minHeight: 64,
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
