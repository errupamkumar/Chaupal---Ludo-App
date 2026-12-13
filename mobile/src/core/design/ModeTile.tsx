import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, radii, sizes, spacing, typography } from './tokens';

export interface ModeTileProps {
  /** The picture in the tile's window: emoji text or a small drawing. */
  readonly icon: ReactNode;
  readonly title: string;
  readonly subtitle: string;
  readonly face: string;
  readonly edge: string;
  /** Text colour on the face (dark ink on light faces such as yellow). */
  readonly ink?: string;
  readonly onPress: () => void;
  /** Small marigold tag on the top edge, e.g. "2 vs 2" or "NEW". */
  readonly badge?: string;
  readonly testID?: string;
}

/**
 * A game-mode tile (redesign round 2): a coloured key with an ink outline and a darker edge under
 * it, a parchment window holding the picture, then the mode's name and one plain line. Picture
 * first, so a player who reads little still finds the game. It sinks into its edge when pressed.
 */
export function ModeTile({
  icon,
  title,
  subtitle,
  face,
  edge,
  ink = colors.inkOnDark,
  onPress,
  badge,
  testID,
}: ModeTileProps) {
  const press = useSharedValue(0);
  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (sizes.pressDepth - 1) * press.value }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${title}. ${subtitle}. ${badge}` : `${title}. ${subtitle}`}
      onPress={onPress}
      onPressIn={() => {
        press.value = withTiming(1, { duration: 70 });
      }}
      onPressOut={() => {
        press.value = withSpring(0, { damping: 11, stiffness: 220 });
      }}
      testID={testID}
      style={[styles.tile, { backgroundColor: edge }]}
    >
      <Animated.View style={[styles.face, { backgroundColor: face }, faceStyle]}>
        <View style={styles.window}>
          {typeof icon === 'string' ? <Text style={styles.icon}>{icon}</Text> : icon}
        </View>
        <Text style={[styles.title, { color: ink }]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={[styles.subtitle, { color: ink }]} numberOfLines={2}>
          {subtitle}
        </Text>
      </Animated.View>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    borderWidth: sizes.outline,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingBottom: sizes.pressDepth,
  },
  face: {
    flexGrow: 1,
    borderRadius: radii.button - 3,
    paddingTop: 7,
    paddingHorizontal: 7,
    paddingBottom: spacing.s,
  },
  window: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: 6,
  },
  icon: { fontSize: 28, lineHeight: 38, textAlign: 'center' },
  title: { ...typography.label, lineHeight: 20 },
  subtitle: { ...typography.small },
  badge: {
    position: 'absolute',
    right: 8,
    top: -10,
    paddingHorizontal: spacing.s,
    paddingVertical: 2,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.marigold,
  },
  badgeText: { ...typography.small, fontFamily: typography.label.fontFamily, color: colors.ink },
});
