import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, sizes } from '../../../core/design/tokens';

/** Pip positions on a 3×3 grid for each face. */
const PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export interface DiceProps {
  readonly value: number | null;
  readonly enabled: boolean;
  readonly color: string;
  readonly label: string;
  readonly onRoll: () => void;
}

/** The big dice button, bottom-centre for one-handed play (BRD UX). */
export function Dice({ value, enabled, color, label, onRoll }: DiceProps) {
  const pips = value ? PIPS[value] ?? [] : [];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onRoll}
      testID="dice"
      style={({ pressed }) => [
        styles.dice,
        { borderColor: color, opacity: pressed ? 0.8 : 1 },
        enabled && styles.enabled,
      ]}
    >
      <View style={styles.grid}>
        {Array.from({ length: 9 }, (_, i) => (
          <View key={i} style={styles.slot}>
            {pips.includes(i) && <View style={[styles.pip, { backgroundColor: colors.ink }]} />}
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dice: {
    width: sizes.dice,
    height: sizes.dice,
    borderRadius: 18,
    borderWidth: 5,
    backgroundColor: colors.surface,
    padding: 10,
  },
  enabled: { elevation: 8, borderWidth: 7 },
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  slot: { width: '33.33%', height: '33.33%', alignItems: 'center', justifyContent: 'center' },
  pip: { width: 14, height: 14, borderRadius: 7 },
});
