import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radii, sizes, spacing } from './tokens';

export interface ModeTileProps {
  readonly icon: string;
  readonly title: string;
  readonly subtitle: string;
  readonly face: string;
  readonly edge: string;
  /** Text colour on the face (dark ink on light faces such as yellow). */
  readonly ink?: string;
  readonly onPress: () => void;
  /** Small corner ribbon, e.g. "2 vs 2" or "NEW". */
  readonly badge?: string;
  /** Which top corner carries the badge: the one away from the board's centre. */
  readonly badgeSide?: 'left' | 'right';
  readonly testID?: string;
  /** Side of the square tile. */
  readonly size: number;
}

/**
 * A square game-mode tile, drawn like one home (yard) of a Ludo board: a coloured square with a
 * white inner yard holding the picture. Four of them make the Home grid look like the board itself.
 * It presses down into its darker edge like a physical key.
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
  badgeSide = 'right',
  testID,
  size,
}: ModeTileProps) {
  const press = useSharedValue(0);
  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -sizes.buttonDepth * (1 - press.value) }],
  }));
  const yard = Math.round(size * 0.44);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      onPressIn={() => {
        press.value = withTiming(1, { duration: 70 });
      }}
      onPressOut={() => {
        press.value = withSpring(0, { damping: 11, stiffness: 220 });
      }}
      testID={testID}
      style={[styles.edge, { backgroundColor: edge, width: size, height: size }]}
    >
      <Animated.View style={[styles.face, { backgroundColor: face }, faceStyle]}>
        <View style={styles.gloss} />
        <View style={[styles.yard, { width: yard, height: yard, borderRadius: yard * 0.26 }]}>
          <Text style={[styles.icon, { fontSize: yard * 0.52, lineHeight: yard * 0.7 }]}>
            {icon}
          </Text>
        </View>
        <View style={styles.texts}>
          <Text style={[styles.title, { color: ink }]} numberOfLines={2} adjustsFontSizeToFit>
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit>
            {subtitle}
          </Text>
        </View>
        {badge ? (
          <View style={[styles.badge, badgeSide === 'left' ? styles.badgeLeft : styles.badgeRight]}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edge: {
    borderRadius: radii.l,
    paddingTop: sizes.buttonDepth,
  },
  face: {
    flex: 1,
    borderRadius: radii.l,
    borderWidth: 2.5,
    borderColor: colors.border,
    padding: spacing.s,
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  gloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '42%',
    backgroundColor: 'rgba(255,255,255,0.13)',
  },
  yard: {
    marginTop: spacing.xs,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: 'rgba(43,29,20,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  icon: { textAlign: 'center' },
  texts: { alignSelf: 'stretch', alignItems: 'center' },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 17,
    lineHeight: 23,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    lineHeight: 17,
    opacity: 0.92,
    textAlign: 'center',
  },
  badge: {
    position: 'absolute',
    top: 10,
    width: 100,
    paddingVertical: 2,
    backgroundColor: colors.marigold,
    alignItems: 'center',
  },
  badgeRight: { right: -28, transform: [{ rotate: '35deg' }] },
  badgeLeft: { left: -28, transform: [{ rotate: '-35deg' }] },
  badgeText: { fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 15, color: colors.ink },
});
