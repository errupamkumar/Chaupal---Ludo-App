import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radii, spacing } from '../../../core/design/tokens';
import { HOME } from '../engine/types';
import type { SeatColor } from './geometry';

export interface ChipPlayer {
  readonly name: string;
  readonly avatar: string;
  readonly color: SeatColor;
  readonly tokens: readonly number[];
  /** Small tag after the count, e.g. the partner in Team Up or 🤖 for a computer seat. */
  readonly tag?: string;
}

/**
 * A player at a corner of the board, next to their yard (like a real table): avatar in their
 * colour, name and tokens home. The player whose turn it is pulses and shows a dice badge.
 */
export function PlayerChip({
  player,
  active,
  mirrored,
  turnLabel,
}: {
  player: ChipPlayer;
  active: boolean;
  /** Avatar on the right, for chips on the right-hand side. */
  mirrored: boolean;
  turnLabel: string;
}) {
  const color = colors.seat[player.color];
  const home = player.tokens.filter(p => p === HOME).length;
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = active ? withRepeat(withTiming(1, { duration: 650 }), -1, true) : withTiming(0);
  }, [active, pulse]);
  const glow = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.06 }],
    opacity: active ? 1 : 0.92,
  }));

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${player.name}, ${home}/${player.tokens.length}${
        active ? `, ${turnLabel}` : ''
      }`}
      style={[
        styles.chip,
        mirrored && styles.mirrored,
        active ? { borderColor: color } : styles.idle,
        active && styles.active,
        glow,
      ]}
    >
      <View
        style={[
          styles.avatar,
          { backgroundColor: color, borderColor: colors.seatDark[player.color] },
        ]}
      >
        <Text style={styles.avatarText}>{player.avatar}</Text>
        {active ? (
          <View style={[styles.diceBadge, mirrored ? styles.badgeLeft : styles.badgeRight]}>
            <Text style={styles.diceText}>🎲</Text>
          </View>
        ) : null}
      </View>
      <View style={[styles.texts, mirrored && styles.textsMirrored]}>
        <Text style={styles.name} numberOfLines={1}>
          {player.name}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          🏠 {home}/{player.tokens.length}
          {player.tag ? `  ${player.tag}` : ''}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    maxWidth: '48%',
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: spacing.s,
    borderRadius: radii.round,
    borderWidth: 3,
    backgroundColor: colors.surface,
  },
  mirrored: { flexDirection: 'row-reverse', paddingLeft: spacing.s, paddingRight: 4 },
  active: { elevation: 6 },
  idle: { borderColor: 'rgba(43,29,20,0.18)' },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: radii.round,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 22, lineHeight: 28 },
  diceBadge: {
    position: 'absolute',
    bottom: -6,
    width: 22,
    height: 22,
    borderRadius: radii.round,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  badgeRight: { right: -6 },
  badgeLeft: { left: -6 },
  diceText: { fontSize: 13, lineHeight: 17 },
  texts: { flexShrink: 1 },
  textsMirrored: { alignItems: 'flex-end' },
  name: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 20, color: colors.ink },
  detail: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.inkMuted },
});
