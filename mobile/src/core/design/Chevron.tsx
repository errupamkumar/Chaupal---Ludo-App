import React from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * The "go on" arrow at the end of a wide button, drawn (not a text glyph) and centred in its own
 * 24 dp box, so a long label can never run into it.
 */
export function Chevron({ color, size = 24 }: { color: string; size?: number }) {
  const arm = Math.round(size * 0.42);
  return (
    <View style={[styles.box, { width: size, height: size }]} accessible={false}>
      <View
        style={[
          styles.arm,
          {
            width: arm,
            height: arm,
            borderColor: color,
            borderTopWidth: size * 0.13,
            borderRightWidth: size * 0.13,
            marginLeft: -size * 0.12,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  arm: { borderRadius: 2, transform: [{ rotate: '45deg' }] },
});
