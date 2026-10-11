import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radii, sizes, spacing } from './tokens';

export interface ModeTileProps {
  readonly icon: string;
  readonly title: string;
  readonly subtitle: string;
  readonly face: string;
  readonly edge: string;
  readonly onPress: () => void;
  /** Small corner ribbon, e.g. "2 vs 2" or "NEW". */
  readonly badge?: string;
  readonly testID?: string;
}

/**
 * A big, glossy game-mode tile for the home grid (two per row). Like BigButton it presses down into
 * its darker edge; the icon sits in a white medallion so it reads at a glance in sunlight.
 */
export function ModeTile({
  icon,
  title,
  subtitle,
  face,
  edge,
  onPress,
  badge,
  testID,
}: ModeTileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      testID={testID}
      style={[styles.edge, { backgroundColor: edge }]}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.face,
            {
              backgroundColor: face,
              transform: [{ translateY: pressed ? 0 : -sizes.buttonDepth }],
            },
          ]}
        >
          <View style={styles.gloss} />
          <View style={styles.medallion}>
            <Text style={styles.icon}>{icon}</Text>
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
          {badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edge: {
    flex: 1,
    borderRadius: radii.l,
    marginTop: sizes.buttonDepth,
  },
  face: {
    minHeight: 150,
    borderRadius: radii.l,
    borderWidth: 2.5,
    borderColor: colors.border,
    padding: spacing.s + 2,
    alignItems: 'center',
    gap: 2,
    overflow: 'hidden',
  },
  gloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  medallion: {
    width: 62,
    height: 62,
    borderRadius: radii.round,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: 'rgba(43,29,20,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
    elevation: 3,
  },
  icon: { fontSize: 32, lineHeight: 42 },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 17,
    lineHeight: 24,
    color: colors.inkOnDark,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    lineHeight: 17,
    color: 'rgba(255,255,255,0.92)',
    textAlign: 'center',
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: -26,
    width: 96,
    paddingVertical: 2,
    backgroundColor: colors.marigold,
    transform: [{ rotate: '35deg' }],
    alignItems: 'center',
  },
  badgeText: { fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 15, color: colors.ink },
});
