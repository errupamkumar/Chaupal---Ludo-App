import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, shade, sizes, spacing, typography } from './tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'marigold' | 'leaf' | 'plain';

export interface BigButtonProps {
  readonly label: string;
  /** Short second line, e.g. "2 tokens · 5–8 min". */
  readonly subtitle?: string;
  /** Icon glyph shown in a round badge: every key action has an icon (NFR-Accessibility). */
  readonly icon: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  readonly disabled?: boolean;
  readonly testID?: string;
}

const FACE: Record<ButtonVariant, { face: string; edge: string; ink: string; badge: string }> = {
  primary: { face: colors.primary, edge: shade.primary, ink: colors.inkOnDark, badge: '#FFFFFF33' },
  secondary: {
    face: colors.secondary,
    edge: shade.secondary,
    ink: colors.inkOnDark,
    badge: '#FFFFFF33',
  },
  marigold: { face: colors.marigold, edge: shade.marigold, ink: colors.ink, badge: '#FFFFFF66' },
  leaf: { face: colors.leaf, edge: shade.leaf, ink: colors.inkOnDark, badge: '#FFFFFF33' },
  plain: {
    face: colors.surface,
    edge: colors.border,
    ink: colors.ink,
    badge: colors.backgroundDeep,
  },
};

/**
 * A large, tactile, icon-first button for one-handed play by low-literacy players. The face sits on
 * a darker edge and presses down into it, like a physical key.
 */
export function BigButton({
  label,
  subtitle,
  icon,
  onPress,
  variant = 'primary',
  disabled = false,
  testID,
}: BigButtonProps) {
  const palette = FACE[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${label}. ${subtitle}` : label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={[styles.edge, { backgroundColor: palette.edge }, disabled && styles.disabled]}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.face,
            {
              backgroundColor: palette.face,
              transform: [{ translateY: pressed ? 0 : -sizes.buttonDepth }],
            },
          ]}
        >
          <View style={[styles.badge, { backgroundColor: palette.badge }]}>
            <Text style={styles.icon}>{icon}</Text>
          </View>
          <View style={styles.texts}>
            <Text style={[styles.label, { color: palette.ink }]} numberOfLines={2}>
              {label}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: palette.ink }]} numberOfLines={2}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edge: {
    borderRadius: radii.l,
    marginTop: sizes.buttonDepth,
  },
  disabled: { opacity: 0.45 },
  face: {
    minHeight: sizes.bigButtonHeight,
    borderRadius: radii.l,
    borderWidth: 2.5,
    borderColor: colors.border,
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.s,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
  },
  badge: {
    width: 52,
    height: 52,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 28 },
  texts: { flex: 1 },
  label: { ...typography.button },
  subtitle: { ...typography.caption, opacity: 0.9 },
});
