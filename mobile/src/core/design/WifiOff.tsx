import React from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * A crossed-out Wi-Fi sign ("no internet needed"), built from plain views so it needs no image or
 * icon font: three arcs, a dot and a slash. Decorative; the words beside it carry the meaning.
 */
export function WifiOff({ size = 18, color = '#FFFFFF' }: { size?: number; color?: string }) {
  const stroke = Math.max(1.6, size * 0.095);
  // Arcs of radius 15, 10 and 5 round (12, 19.6) in a 24-unit box, as in the prototype's icon.
  const centreY = size * 0.817;
  const arc = (diameter: number) => (
    <View
      key={diameter}
      style={[
        styles.arc,
        {
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          borderWidth: stroke,
          borderTopColor: color,
          left: (size - diameter) / 2,
          top: centreY - diameter / 2,
        },
      ]}
    />
  );
  const dot = size * 0.15;
  return (
    <View
      style={{ width: size, height: size }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {[size * 1.25, size * 0.83, size * 0.42].map(arc)}
      <View
        style={[
          styles.dot,
          {
            left: (size - dot) / 2,
            top: centreY - dot / 2,
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            backgroundColor: color,
          },
        ]}
      />
      <View
        style={[
          styles.slash,
          {
            width: size * 1.06,
            height: stroke * 1.2,
            borderRadius: stroke,
            left: -size * 0.03,
            top: size / 2 - stroke / 2,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  arc: { position: 'absolute', borderColor: 'transparent' },
  dot: { position: 'absolute' },
  slash: { position: 'absolute', transform: [{ rotate: '45deg' }] },
});
