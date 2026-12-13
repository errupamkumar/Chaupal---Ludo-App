import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { withTap } from '../audio/sounds';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radii, sizes, spacing, typography } from './tokens';

export interface ModeTileProps {
  /** The picture in the tile's window: emoji text or a small drawing. */
  readonly icon: ReactNode;
  /** One short word under the picture ("Family"). */
  readonly title: string;
  /** What a screen reader says (the full name and one plain line); not drawn. */
  readonly a11yLabel: string;
  readonly face: string;
  readonly edge: string;
  /** Text colour on the face (dark ink on light faces such as yellow). */
  readonly ink?: string;
  readonly onPress: () => void;
  /** Small tag on the top edge, e.g. "2 vs 2" or "NEW". */
  readonly badge?: string;
  /** big: the first row's two tiles; compact: three in a row. */
  readonly size?: 'big' | 'compact';
  /** A smaller window for short screens (5-inch phones). */
  readonly dense?: boolean;
  /**
   * Not playable yet: the one "coming soon" look (parchment face, faded picture, 🔒 tag). It
   * still takes a tap, so the screen can say when it comes.
   */
  readonly soon?: boolean;
  readonly testID?: string;
}

const WINDOW = { big: { normal: 60, dense: 52 }, compact: { normal: 48, dense: 44 } } as const;

/**
 * A game-mode tile (redesign round 2): a coloured key with an ink outline and a darker edge under
 * it, a parchment window holding the picture, then one short word. Picture first, so a player who
 * reads little still finds the game; the full name is for the screen reader. It sinks into its
 * edge when pressed.
 */
export function ModeTile({
  icon,
  title,
  a11yLabel,
  face,
  edge,
  ink = colors.inkOnDark,
  onPress,
  badge,
  size = 'big',
  dense = false,
  soon = false,
  testID,
}: ModeTileProps) {
  const press = useSharedValue(0);
  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (sizes.pressDepth - 1) * press.value }],
  }));
  const windowHeight = WINDOW[size][dense ? 'dense' : 'normal'];
  const big = size === 'big';
  const tileFace = soon ? colors.soon.face : face;
  const tileEdge = soon ? colors.soon.edge : edge;
  const tileInk = soon ? colors.soon.ink : ink;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge && !soon ? `${a11yLabel}. ${badge}` : a11yLabel}
      accessibilityState={soon ? { disabled: true } : undefined}
      onPress={withTap(onPress)}
      onPressIn={() => {
        press.value = withTiming(1, { duration: 70 });
      }}
      onPressOut={() => {
        press.value = withSpring(0, { damping: 11, stiffness: 220 });
      }}
      testID={testID}
      style={[styles.tile, { backgroundColor: tileEdge }]}
    >
      <Animated.View style={[styles.face, { backgroundColor: tileFace }, faceStyle]}>
        <View style={[styles.window, { height: windowHeight }, soon && styles.faded]}>
          {typeof icon === 'string' ? (
            <Text style={big ? styles.iconBig : styles.icon}>{icon}</Text>
          ) : (
            icon
          )}
        </View>
        <Text style={[styles.title, { color: tileInk }]} numberOfLines={2}>
          {title}
        </Text>
      </Animated.View>
      {badge ? (
        <View style={[styles.badge, soon && styles.badgeSoon]}>
          <Text style={styles.badgeText} numberOfLines={1}>
            {badge}
          </Text>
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
  faded: { opacity: 0.55 },
  icon: { fontSize: 28, lineHeight: 38, textAlign: 'center' },
  iconBig: { fontSize: 34, lineHeight: 44, textAlign: 'center' },
  title: { ...typography.label, lineHeight: 20, textAlign: 'center' },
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
  badgeSoon: { backgroundColor: colors.surface },
  badgeText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, color: colors.ink },
});
