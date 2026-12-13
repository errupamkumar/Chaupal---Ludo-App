import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, sizes } from './tokens';

/** Pip positions on a 3 × 3 grid for each face. */
export const PIPS: Readonly<Record<number, readonly number[]>> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/**
 * A white dice face in the redesign's look: parchment-white with an ink outline and a 4 dp tan edge
 * underneath, round ink pips (a single maroon pip on the 1). Drawn with plain views. `size` is the
 * face's side; the edge adds a little below it.
 */
export function DieFace({
  value,
  size,
  style,
}: {
  value: number;
  size: number;
  style?: StyleProp<ViewStyle>;
}) {
  const radius = Math.round(size * 0.23);
  const depth = Math.max(3, Math.round(size * 0.075));
  const pip = Math.max(5, Math.round(size * 0.17));
  const pips = PIPS[value] ?? [];
  const pipColor = value === 1 ? colors.primary : colors.ink;
  return (
    <View style={[{ width: size, height: size + depth }, style]}>
      <View
        style={[styles.edge, { top: depth, width: size, height: size, borderRadius: radius }]}
      />
      <View
        style={[
          styles.face,
          { width: size, height: size, borderRadius: radius, padding: Math.round(size * 0.12) },
        ]}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <View key={i} style={styles.slot}>
            {pips.includes(i) ? (
              <View
                style={{
                  width: pip,
                  height: pip,
                  borderRadius: pip / 2,
                  backgroundColor: pipColor,
                }}
              />
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  edge: {
    position: 'absolute',
    left: 0,
    backgroundColor: colors.diceEdge,
    borderWidth: sizes.outline,
    borderColor: colors.border,
  },
  face: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.surface,
    borderWidth: sizes.outline,
    borderColor: colors.border,
  },
  slot: { width: '33.33%', height: '33.33%', alignItems: 'center', justifyContent: 'center' },
});
