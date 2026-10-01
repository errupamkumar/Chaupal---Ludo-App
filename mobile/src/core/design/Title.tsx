import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from './tokens';

/** The app wordmark: big Devanagari title with a marigold underline. */
export function Title({ text, subtitle }: { text: string; subtitle?: string }) {
  return (
    <View style={styles.wrap} accessibilityRole="header">
      <Text style={styles.title}>{text}</Text>
      <View style={styles.underline} />
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.s },
  title: { ...typography.display, color: colors.primary, textAlign: 'center' },
  underline: {
    width: 96,
    height: 6,
    borderRadius: radii.round,
    backgroundColor: colors.marigold,
    marginTop: -spacing.s,
  },
  subtitle: { ...typography.heading, color: colors.ink, textAlign: 'center' },
});
