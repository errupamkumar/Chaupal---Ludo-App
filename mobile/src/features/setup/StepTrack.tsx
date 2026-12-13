import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../core/design/tokens';

/**
 * Setup progress: one small square per question. Answered ones are marigold, the current one is
 * maroon, the rest are empty, so "how much is left" reads without numbers.
 */
export function StepTrack({ step, total, label }: { step: number; total: number; label: string }) {
  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 1, max: total, now: step + 1 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[styles.cell, i < step && styles.done, i === step && styles.current]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', gap: 6, alignSelf: 'center' },
  cell: {
    width: 30,
    height: 16,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  done: { backgroundColor: colors.marigold },
  current: { backgroundColor: colors.primary },
});
