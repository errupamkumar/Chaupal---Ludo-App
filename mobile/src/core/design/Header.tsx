import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IconButton } from './IconButton';
import { colors, spacing, typography } from './tokens';

/** Screen title with a back button on the left and an optional action on the right. */
export function Header({
  title,
  onBack,
  backLabel,
  right,
}: {
  title: string;
  onBack: () => void;
  backLabel: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.bar}>
      <IconButton icon="⬅️" label={backLabel} onPress={onBack} testID="back" />
      <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  title: { ...typography.title, fontSize: 24, lineHeight: 34, color: colors.primary, flex: 1 },
  right: { minWidth: 56, alignItems: 'flex-end' },
});
