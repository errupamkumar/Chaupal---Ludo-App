import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radii } from './tokens';

/** A round emoji avatar with a coloured ring and an optional level badge. */
export function Avatar({
  emoji,
  size = 56,
  ring = colors.marigold,
  level,
}: {
  emoji: string;
  size?: number;
  ring?: string;
  level?: number;
}) {
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: ring,
            borderWidth: Math.max(3, size / 14),
          },
        ]}
      >
        <Text style={{ fontSize: size * 0.5, lineHeight: size * 0.66 }}>{emoji}</Text>
      </View>
      {level !== undefined ? (
        <View style={styles.level}>
          <Text style={styles.levelText}>{level}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  level: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 4,
    borderRadius: radii.round,
    backgroundColor: colors.secondary,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelText: { fontFamily: fonts.extrabold, fontSize: 12, lineHeight: 17, color: colors.inkOnDark },
});
