import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import React, { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../../core/design/tokens';
import { SKY } from './sky';

const RAYS = 14;
/** Fixed "first stars" in the sky, as fractions of the hero's width and height. */
const STARS: readonly [number, number, number][] = [
  [0.08, 0.36, 1.6],
  [0.2, 0.62, 1.2],
  [0.31, 0.3, 1.4],
  [0.7, 0.33, 1.3],
  [0.83, 0.58, 1.7],
  [0.93, 0.4, 1.1],
];

/**
 * The Home hero's sky, drawn with Skia: dusk gradient, first stars, a setting sun with slowly
 * turning rays (still under reduced motion) and the parchment hills Home's content stands on.
 * Kept apart from the layout so screen tests can replace it (Skia does not render under Jest).
 */
export function HeroSky({ width, height }: { width: number; height: number }) {
  const horizon = height - 30;
  const cx = width / 2;
  const reduced = useReducedMotion();
  const turn = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      return undefined;
    }
    turn.value = withRepeat(
      withTiming(Math.PI * 2, { duration: 90_000, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(turn);
  }, [reduced, turn]);
  const spin = useDerivedValue(() => [{ rotate: turn.value }]);

  const rays = useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    const reach = Math.max(width, height) * 1.2;
    const half = (Math.PI / RAYS) * 0.42;
    for (let i = 0; i < RAYS; i++) {
      const a = (i * 2 * Math.PI) / RAYS;
      builder
        .moveTo(cx, horizon)
        .lineTo(cx + reach * Math.cos(a - half), horizon + reach * Math.sin(a - half))
        .lineTo(cx + reach * Math.cos(a + half), horizon + reach * Math.sin(a + half))
        .close();
    }
    return builder.build();
  }, [cx, horizon, width, height]);

  const hills = useMemo(
    () =>
      Skia.PathBuilder.Make()
        .moveTo(0, horizon - 4)
        .cubicTo(width * 0.28, horizon - 30, width * 0.52, horizon + 10, width, horizon - 16)
        // Past the canvas edge, so its last pixel row is solid parchment, not a soft seam.
        .lineTo(width + 2, horizon - 16)
        .lineTo(width + 2, height + 4)
        .lineTo(-2, height + 4)
        .lineTo(-2, horizon - 4)
        .close()
        .build(),
    [width, height, horizon],
  );

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, height)}
          colors={[SKY.top, SKY.middle, SKY.low, SKY.horizon]}
          positions={[0, 0.45, 0.78, 1]}
        />
      </Rect>
      {STARS.map(([x, y, r]) => (
        <Circle
          key={`${x}-${y}`}
          cx={x * width}
          cy={y * height}
          r={r}
          color="rgba(255,244,222,0.75)"
        />
      ))}
      <Group origin={vec(cx, horizon)} transform={spin}>
        <Path path={rays} color="rgba(255,214,102,0.14)" />
      </Group>
      <Circle cx={cx} cy={horizon} r={74}>
        <RadialGradient
          c={vec(cx, horizon)}
          r={74}
          colors={['#FFE7A3', colors.marigold, 'rgba(244,163,0,0)']}
          positions={[0, 0.5, 1]}
        />
      </Circle>
      <Path path={hills} color={colors.background} />
    </Canvas>
  );
}

/** The welcome's full-screen sky: the same dusk with a warm glow behind the greeting. */
export function WelcomeSky({ width, height }: { width: number; height: number }) {
  const glowY = height * 0.36;
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, height)}
          colors={[SKY.top, SKY.middle, SKY.low, SKY.horizon]}
          positions={[0, 0.5, 0.82, 1]}
        />
      </Rect>
      <Circle cx={width / 2} cy={glowY} r={width * 0.55}>
        <RadialGradient
          c={vec(width / 2, glowY)}
          r={width * 0.55}
          colors={['rgba(255,214,102,0.55)', 'rgba(244,163,0,0.18)', 'rgba(244,163,0,0)']}
          positions={[0, 0.45, 1]}
        />
      </Circle>
    </Canvas>
  );
}
