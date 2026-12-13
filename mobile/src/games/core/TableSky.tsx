import { Canvas, LinearGradient, Path, Rect, Skia, vec } from '@shopify/react-native-skia';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { colors } from '../../core/design/tokens';

/** Rangoli dots: a fine grid of tiny dots and, every fourth step, a large faint round. */
const DOT_STEP = 22;
const ROUND_STEP = 88;

function rangoli(width: number, height: number) {
  const dots = Skia.PathBuilder.Make();
  const rounds = Skia.PathBuilder.Make();
  for (let y = DOT_STEP / 2; y < height; y += DOT_STEP) {
    for (let x = DOT_STEP / 2; x < width; x += DOT_STEP) {
      dots.addCircle(x, y, 1.6);
    }
  }
  for (let y = ROUND_STEP / 2; y < height + ROUND_STEP / 2; y += ROUND_STEP) {
    for (let x = ROUND_STEP / 2; x < width + ROUND_STEP / 2; x += ROUND_STEP) {
      rounds.addCircle(x, y, ROUND_STEP * 0.21);
    }
  }
  return { dots: dots.build(), rounds: rounds.build() };
}

/**
 * The game tables' evening sky (redesign round 2): indigo to plum, with faint rangoli dots. One
 * static Skia canvas, drawn once for the window's size: nothing in it moves, so it costs nothing
 * while playing. Kept in its own module so screen tests can replace it (Skia does not render
 * under Jest).
 */
export function TableSky() {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const art = useMemo(() => (size ? rangoli(size.width, size.height) : null), [size]);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize(old =>
      old &&
      Math.round(old.width) === Math.round(width) &&
      Math.round(old.height) === Math.round(height)
        ? old
        : { width, height },
    );
  };
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.base]}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
    >
      {size && art ? (
        <Canvas style={StyleSheet.absoluteFill}>
          <Rect x={0} y={0} width={size.width} height={size.height}>
            <LinearGradient
              start={vec(0, 0)}
              end={vec(0, size.height)}
              colors={[colors.sky.top, colors.sky.middle, colors.sky.table]}
              positions={[0, 0.6, 1]}
            />
          </Rect>
          <Path path={art.rounds} color="rgba(255,255,255,0.05)" />
          <Path path={art.dots} color="rgba(255,255,255,0.08)" />
        </Canvas>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.sky.middle },
});
