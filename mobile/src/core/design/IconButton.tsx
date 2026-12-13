import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { withTap } from '../audio/sounds';
import { colors, sizes } from './tokens';

/**
 * A compact round button with an icon; the label is spoken by screen readers. `tone="sky"` is the
 * dark version for the evening sky (Home's settings button).
 */
export function IconButton({
  icon,
  label,
  onPress,
  testID,
  size = sizes.minTouch + 8,
  tone = 'light',
}: {
  icon: string;
  label: string;
  onPress: () => void;
  testID?: string;
  /** Outer size in dp; never below the 48 dp touch target. */
  size?: number;
  tone?: 'light' | 'sky';
}) {
  const side = Math.max(sizes.minTouch, size);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={withTap(onPress)}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        tone === 'sky' ? styles.sky : styles.light,
        { width: side, height: side, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <Text style={[styles.icon, { fontSize: Math.round(side * 0.44) }]}>{icon}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  light: { borderWidth: 3, borderColor: colors.border, backgroundColor: colors.surface },
  sky: {
    borderWidth: sizes.outline,
    borderColor: 'rgba(255,244,222,0.55)',
    backgroundColor: colors.secondaryDark,
  },
  icon: { textAlign: 'center' },
});
