import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from './tokens';

/** A titled card that groups related choices on settings and setup screens. */
export function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        {icon ? `${icon}  ` : ''}
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.s,
    padding: spacing.m,
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: { ...typography.heading, fontSize: 18, lineHeight: 26, color: colors.ink },
});
