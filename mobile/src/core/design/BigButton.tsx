import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { withTap } from '../audio/sounds';
import { Chevron } from './Chevron';
import { colors, fonts, radii, shade, sizes, spacing, typography } from './tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'marigold' | 'leaf' | 'plain';

export interface BigButtonProps {
  readonly label: string;
  /** Short second line, e.g. "2 tokens · 5–8 min". */
  readonly subtitle?: string;
  /** Icon glyph shown in a round disc: every key action has an icon (NFR-Accessibility). */
  readonly icon: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  readonly disabled?: boolean;
  readonly testID?: string;
  /** m: 56 dp, for most screens; l: 76 dp, for the one main action of a screen. */
  readonly size?: 'm' | 'l';
  /** The "go on" arrow at the end (off for buttons that stay on the screen, like "Keep playing"). */
  readonly chevron?: boolean;
  /** Outer layout, e.g. `{ flex: 1 }` in a row of buttons. */
  readonly style?: StyleProp<ViewStyle>;
  /** A second, smaller picture after the label, e.g. the saved game's mode (🤖, 🐍). */
  readonly extraIcon?: string;
  /** What a screen reader says, when it should say more than the short label. */
  readonly a11yLabel?: string;
}

const DARK_DISC = 'rgba(255,255,255,0.22)';

const FACE: Record<ButtonVariant, { face: string; edge: string; ink: string; disc: string }> = {
  primary: { face: colors.primary, edge: shade.primary, ink: colors.inkOnDark, disc: DARK_DISC },
  secondary: {
    face: colors.secondary,
    edge: shade.secondary,
    ink: colors.inkOnDark,
    disc: DARK_DISC,
  },
  marigold: {
    face: colors.marigold,
    edge: shade.marigold,
    ink: colors.ink,
    disc: colors.backgroundDeep,
  },
  leaf: { face: colors.leaf, edge: shade.leaf, ink: colors.inkOnDark, disc: DARK_DISC },
  plain: {
    face: colors.surface,
    edge: colors.backgroundDeep,
    ink: colors.ink,
    disc: colors.backgroundDeep,
  },
};

/**
 * A large, tactile, icon-first button for one-handed play by low-literacy players: a coloured
 * face with a 2.5 dp ink outline on a 6 dp darker edge. Pressed, the face sinks 5 dp into the
 * edge like a physical key. The text block takes all the free width and may wrap to two lines
 * (Hindi and Bhojpuri), and the drawn chevron sits centred at the end, so they never collide.
 * Text never scales: only the face moves.
 */
export function BigButton({
  label,
  subtitle,
  icon,
  onPress,
  variant = 'primary',
  disabled = false,
  testID,
  size = 'm',
  chevron = true,
  style,
  extraIcon,
  a11yLabel,
}: BigButtonProps) {
  const palette = FACE[variant];
  const large = size === 'l';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11yLabel ?? (subtitle ? `${label}. ${subtitle}` : label)}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={withTap(onPress)}
      testID={testID}
      style={[styles.root, disabled && styles.disabled, style]}
    >
      {({ pressed }) => (
        <>
          <View style={[styles.edge, { backgroundColor: palette.edge }]} />
          <View
            style={[
              styles.face,
              large ? styles.faceLarge : null,
              {
                backgroundColor: palette.face,
                transform: [{ translateY: pressed ? sizes.pressDepth : 0 }],
              },
            ]}
          >
            <View
              style={[
                styles.disc,
                large ? styles.discLarge : null,
                { backgroundColor: palette.disc },
              ]}
            >
              <Text style={large ? styles.iconLarge : styles.icon}>{icon}</Text>
            </View>
            <View style={styles.texts}>
              <Text
                style={[large ? styles.labelLarge : styles.label, { color: palette.ink }]}
                numberOfLines={2}
              >
                {label}
              </Text>
              {subtitle ? (
                <Text
                  style={[large ? styles.subtitleLarge : styles.subtitle, { color: palette.ink }]}
                  numberOfLines={2}
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {extraIcon ? (
              <View style={[styles.extra, { backgroundColor: palette.disc }]}>
                <Text style={styles.extraIcon}>{extraIcon}</Text>
              </View>
            ) : null}
            {chevron ? <Chevron color={palette.ink} /> : null}
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { paddingBottom: sizes.buttonDepth },
  disabled: { opacity: 0.45 },
  edge: {
    position: 'absolute',
    top: sizes.buttonDepth,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: radii.button,
    borderWidth: sizes.outline,
    borderColor: colors.border,
  },
  face: {
    minHeight: sizes.buttonHeight,
    borderRadius: radii.button,
    borderWidth: sizes.outline,
    borderColor: colors.border,
    paddingLeft: 10,
    paddingRight: spacing.m - 4,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  faceLarge: { minHeight: sizes.bigButtonHeight, paddingLeft: spacing.m - 4, gap: spacing.m },
  disc: {
    width: 42,
    height: 42,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discLarge: { width: 52, height: 52 },
  icon: { fontSize: 21, lineHeight: 28 },
  iconLarge: { fontSize: 27, lineHeight: 36 },
  texts: { flex: 1, minWidth: 0 },
  extra: {
    width: 36,
    height: 36,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extraIcon: { fontSize: 19, lineHeight: 26 },
  label: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  labelLarge: { ...typography.button },
  subtitle: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, opacity: 0.88 },
  subtitleLarge: { ...typography.caption, opacity: 0.9 },
});
