import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, sizes, spacing, typography } from './tokens';

export interface BigButtonProps {
  readonly label: string;
  /** Icon glyph shown before the label: every key action has an icon (NFR-Accessibility). */
  readonly icon: string;
  readonly onPress: () => void;
  readonly variant?: 'primary' | 'secondary' | 'plain';
  readonly disabled?: boolean;
  readonly testID?: string;
}

const VARIANTS = {
  primary: { background: colors.primary, ink: colors.primaryInk },
  secondary: { background: colors.secondary, ink: colors.secondaryInk },
  plain: { background: colors.surface, ink: colors.ink },
} as const;

/** A large, icon-first button for one-handed play by low-literacy players. */
export function BigButton({
  label,
  icon,
  onPress,
  variant = 'primary',
  disabled = false,
  testID,
}: BigButtonProps) {
  const palette = VARIANTS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.background, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
      ]}
    >
      <View style={styles.row}>
        <Text style={styles.icon}>{icon}</Text>
        <Text style={[styles.label, { color: palette.ink }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: sizes.bigButtonHeight,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: colors.border,
    paddingHorizontal: spacing.m,
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  icon: { fontSize: 32 },
  label: { ...typography.button, flexShrink: 1 },
});
