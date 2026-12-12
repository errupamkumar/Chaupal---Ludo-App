import React, { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radii, spacing } from './tokens';

export interface ChoiceCardProps {
  readonly label: string;
  readonly hint?: string;
  /** An emoji, or a drawn picture (a coloured token). */
  readonly icon: ReactNode;
  readonly selected: boolean;
  readonly accent: string;
  readonly onPress: () => void;
  readonly testID?: string;
  /** Card width; cards are square so a grid of them reads like a board. */
  readonly size: number;
}

/**
 * One answer on a setup screen: a big square card with a picture first and a word second, for
 * players who read little. The chosen card rises, takes the accent colour and gets a tick.
 */
export function ChoiceCard({
  label,
  hint,
  icon,
  selected,
  accent,
  onPress,
  testID,
  size,
}: ChoiceCardProps) {
  const lift = useSharedValue(selected ? 1 : 0);
  const press = useSharedValue(1);
  useEffect(() => {
    lift.value = withSpring(selected ? 1 : 0, { damping: 14, stiffness: 180 });
  }, [selected, lift]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: press.value * (1 + 0.04 * lift.value) }, { translateY: -4 * lift.value }],
  }));

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={hint ? `${label}. ${hint}` : label}
      onPress={onPress}
      onPressIn={() => {
        press.value = withTiming(0.95, { duration: 90 });
      }}
      onPressOut={() => {
        press.value = withSpring(1, { damping: 12 });
      }}
      testID={testID}
    >
      <Animated.View
        style={[
          styles.card,
          { width: size, height: size },
          selected ? [styles.chosen, { borderColor: accent }] : styles.idle,
          style,
        ]}
      >
        <View
          style={[styles.band, { backgroundColor: selected ? accent : colors.backgroundDeep }]}
        />
        <View style={styles.icon}>
          {typeof icon === 'string' ? <Text style={styles.emoji}>{icon}</Text> : icon}
        </View>
        <Text style={styles.label} numberOfLines={2} adjustsFontSizeToFit>
          {label}
        </Text>
        {hint ? (
          <Text style={styles.hint} numberOfLines={2}>
            {hint}
          </Text>
        ) : null}
        {selected ? (
          <View style={[styles.tick, { backgroundColor: accent }]}>
            <Text style={styles.tickText}>✓</Text>
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chosen: { backgroundColor: colors.surface, borderWidth: 4 },
  card: {
    borderRadius: radii.l,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s,
    paddingBottom: spacing.s,
    gap: 2,
    overflow: 'hidden',
    elevation: 4,
  },
  idle: { borderColor: 'rgba(43,29,20,0.22)', backgroundColor: colors.surface },
  /** A coloured strip along the top, like the edge of a board square. */
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: 10 },
  icon: { height: 64, alignItems: 'center', justifyContent: 'center', marginTop: spacing.s },
  emoji: { fontSize: 46, lineHeight: 60 },
  label: {
    fontFamily: fonts.extrabold,
    fontSize: 19,
    lineHeight: 27,
    color: colors.ink,
    textAlign: 'center',
  },
  hint: {
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  tick: {
    position: 'absolute',
    top: 16,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickText: { fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 24, color: colors.inkOnDark },
});
