import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radii, spacing } from './tokens';

/** The digits of a code, padded with blanks to `length` (extra digits are dropped). */
export function codeSlots(value: string, length: number): string[] {
  return Array.from({ length }, (_, i) => value[i] ?? '');
}

/**
 * A room code as separate digit tiles, easy to read aloud to a friend ("four, two, four...").
 * `active` marks the tile the next typed digit goes into.
 */
export function CodeBoxes({
  value,
  length = 6,
  active,
  testID,
  accessibilityLabel,
}: {
  value: string;
  length?: number;
  active?: number;
  testID?: string;
  accessibilityLabel?: string;
}) {
  return (
    <View
      style={styles.row}
      testID={testID}
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
    >
      {codeSlots(value, length).map((digit, i) => (
        <View
          key={i}
          style={[styles.box, digit !== '' && styles.filled, active === i && styles.active]}
        >
          <Text style={styles.digit}>{digit}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.s },
  box: {
    flex: 1,
    maxWidth: 56,
    aspectRatio: 0.82,
    borderRadius: radii.s,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.inkMuted,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: { borderColor: colors.secondary, backgroundColor: '#EEF0FB' },
  active: { borderColor: colors.marigold, backgroundColor: '#FFF6DC' },
  digit: { fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 40, color: colors.ink },
});
