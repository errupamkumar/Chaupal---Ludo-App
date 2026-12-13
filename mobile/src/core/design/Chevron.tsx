import React from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * The "go on" arrow at the end of a wide button, drawn (not a text glyph) and centred in its own
 * 24 dp box, so a long label can never run into it. Two rounded bars: a view with only two borders
 * and rounded corners drew as a dot on the Android 8 emulator.
 */
export function Chevron({ color, size = 24 }: { color: string; size?: number }) {
  const thick = Math.max(2.5, size * 0.13);
  const reach = size * 0.27;
  const length = reach * Math.SQRT2 + thick;
  const bar = {
    width: length,
    height: thick,
    borderRadius: thick / 2,
    backgroundColor: color,
    left: size / 2 - length / 2 - reach * 0.15,
  };
  return (
    <View style={{ width: size, height: size }} accessible={false}>
      <View
        style={[
          styles.bar,
          bar,
          { top: size / 2 - reach / 2 - thick / 2, transform: [{ rotate: '45deg' }] },
        ]}
      />
      <View
        style={[
          styles.bar,
          bar,
          { top: size / 2 + reach / 2 - thick / 2, transform: [{ rotate: '-45deg' }] },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute' },
});
