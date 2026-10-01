import { Canvas, Circle, Line, Path, Skia, vec } from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { colors } from './tokens';

const FLAG_COLORS = [
  colors.primary,
  colors.marigold,
  colors.leaf,
  colors.secondary,
  colors.seat.red,
  colors.marigold,
];

/**
 * A toran: the strings of festive triangular flags hung over doorways and village squares at
 * melas and weddings. Drawn with Skia so it costs no image download and scales to any width.
 */
export function Toran({ height = 46 }: { height?: number }) {
  const { width } = useWindowDimensions();
  const flagWidth = 30;
  const count = Math.ceil(width / flagWidth);
  const ropeY = 8;

  const flags = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const x = i * flagWidth;
        const sag = Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 6;
        const top = ropeY + sag;
        const path = Skia.PathBuilder.Make()
          .moveTo(x + 2, top)
          .lineTo(x + flagWidth - 2, top)
          .lineTo(x + flagWidth / 2, top + height - 16)
          .close()
          .build();
        return { path, color: FLAG_COLORS[i % FLAG_COLORS.length] ?? colors.marigold, x, top };
      }),
    [count, height],
  );

  return (
    <Canvas style={{ width, height }} accessible={false}>
      {flags.map(flag => (
        <Path key={flag.x} path={flag.path} color={flag.color} />
      ))}
      {flags.map(flag => (
        <Circle
          key={`dot-${flag.x}`}
          cx={flag.x + flagWidth / 2}
          cy={flag.top + 9}
          r={2.5}
          color={colors.surface}
        />
      ))}
      <Line p1={vec(0, ropeY)} p2={vec(width, ropeY)} color={colors.boardFrame} strokeWidth={2} />
    </Canvas>
  );
}
