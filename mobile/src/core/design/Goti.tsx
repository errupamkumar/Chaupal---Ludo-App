import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Oval,
  Path,
  RadialGradient,
  vec,
} from '@shopify/react-native-skia';
import React from 'react';
import { View } from 'react-native';
import {
  ovalRect,
  PAWN_BASE_PATH,
  PAWN_BASE_TOP,
  PAWN_BODY_PATH,
  PAWN_COLLAR,
  PAWN_GLOSS_PATH,
  PAWN_HEAD,
  PAWN_SHADOW,
  PAWN_SHINE,
  PAWN_VIEW,
  pawnGradients,
  type PawnColor,
} from './gotiArt';

export type { PawnColor } from './gotiArt';

const EDGE = 'rgba(43,29,20,0.6)';

/**
 * The pawn's shapes in its own units (origin at the centre of the base), for use inside any Skia
 * canvas: wrap it in a Group that moves and scales it. Drawn from docs/redesign/assets/goti-*.svg.
 */
export function PawnShape({ color, shadow = true }: { color: PawnColor; shadow?: boolean }) {
  const { body, head } = pawnGradients(color);
  const bodyFill = (x: number) => (
    <LinearGradient
      start={vec(-x, 0)}
      end={vec(x, 0)}
      colors={body.colors}
      positions={body.positions}
    />
  );
  return (
    <Group>
      {shadow ? <Oval rect={ovalRect(PAWN_SHADOW)} color="rgba(0,0,0,0.44)" /> : null}
      <Path path={PAWN_BASE_PATH}>{bodyFill(8.2)}</Path>
      <Path path={PAWN_BASE_PATH} style="stroke" strokeWidth={1} color={EDGE} />
      <Oval rect={ovalRect(PAWN_BASE_TOP)}>{bodyFill(8.2)}</Oval>
      <Oval rect={ovalRect(PAWN_BASE_TOP)} style="stroke" strokeWidth={1} color={EDGE} />
      <Path path={PAWN_BODY_PATH}>{bodyFill(6.9)}</Path>
      <Path path={PAWN_BODY_PATH} style="stroke" strokeWidth={1} color={EDGE} />
      <Oval rect={ovalRect(PAWN_COLLAR)}>{bodyFill(4.6)}</Oval>
      <Oval
        rect={ovalRect(PAWN_COLLAR)}
        style="stroke"
        strokeWidth={0.8}
        color="rgba(43,29,20,0.5)"
      />
      <Circle cx={PAWN_HEAD.cx} cy={PAWN_HEAD.cy} r={PAWN_HEAD.r}>
        <RadialGradient
          c={vec(-1.8, -25.8)}
          r={10}
          colors={head.colors}
          positions={head.positions}
        />
      </Circle>
      <Circle
        cx={PAWN_HEAD.cx}
        cy={PAWN_HEAD.cy}
        r={PAWN_HEAD.r}
        style="stroke"
        strokeWidth={1}
        color={EDGE}
      />
      <Oval rect={ovalRect(PAWN_SHINE)} color="rgba(255,255,255,0.65)" />
      <Path
        path={PAWN_GLOSS_PATH}
        style="stroke"
        strokeWidth={1.4}
        strokeCap="round"
        color="rgba(255,255,255,0.35)"
      />
    </Group>
  );
}

/**
 * One standing pawn on its own (docks, Home, setup): `size` is its height in dp. Decorative, so
 * screen readers skip it; the words beside it say whose it is.
 */
export function Goti({ seat, size }: { seat: PawnColor; size: number }) {
  const scale = size / PAWN_VIEW.height;
  const width = PAWN_VIEW.width * scale;
  return (
    <View
      style={{ width, height: size }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Canvas style={{ width, height: size }} pointerEvents="none">
        <Group
          transform={[{ scale }, { translateX: -PAWN_VIEW.left }, { translateY: -PAWN_VIEW.top }]}
        >
          <PawnShape color={seat} />
        </Group>
      </Canvas>
    </View>
  );
}
