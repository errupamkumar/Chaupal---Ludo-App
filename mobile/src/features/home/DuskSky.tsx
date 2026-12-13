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
import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { MINI_MARGIN, MINI_VIEW } from '../../core/design/boardArt';
import { PawnShape } from '../../core/design/Goti';
import { PAWN_VIEW } from '../../core/design/gotiArt';
import { MiniBoardShape } from '../../core/design/MiniBoard';
import { heroLayout } from './heroLayout';
import { SKY } from './sky';

const PARCHMENT = '#FFF4DE';

/** Two offset grids of tiny stars, as in the prototype's dotted sky. */
function starDots(width: number, height: number) {
  const bright = Skia.PathBuilder.Make();
  const faint = Skia.PathBuilder.Make();
  const reach = height * 0.72;
  for (let y = 0; y < reach; y += 41) {
    for (let x = 0; x < width; x += 53) {
      bright.addCircle(x + 26, y + 20, 1.1);
    }
  }
  for (let y = 11; y < reach; y += 29) {
    for (let x = 17; x < width; x += 37) {
      faint.addCircle(x, y, 1);
    }
  }
  return { bright: bright.build(), faint: faint.build() };
}

/**
 * The Home hero's scene, drawn with Skia in one static canvas (nothing here animates, so it costs
 * nothing after the first frame): the evening sky with faint star dots, a Ludo board tilted away
 * like a table seen from a chair, and four standing pawns at its sides. Kept apart from the layout
 * so screen tests can replace it (Skia does not render under Jest).
 */
export function HeroSky({ width, height }: { width: number; height: number }) {
  const stars = useMemo(() => starDots(width, height), [width, height]);
  const { board, pawns, perspective } = heroLayout(width, height);
  const scale = board.size / MINI_VIEW;
  // The stars fade out towards the board, as if the sky were brighter near the horizon.
  const fade = (
    <LinearGradient
      start={vec(0, 0)}
      end={vec(0, height * 0.7)}
      colors={[PARCHMENT, PARCHMENT, `${PARCHMENT}00`]}
      positions={[0, 0.57, 1]}
    />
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
      <Path path={stars.bright}>{fade}</Path>
      <Path path={stars.faint} opacity={0.6}>
        {fade}
      </Path>
      <Group
        origin={vec(board.x + board.size / 2, board.y + board.size / 2)}
        transform={[{ perspective }, { rotateX: (58 * Math.PI) / 180 }]}
      >
        <Group
          transform={[
            { translateX: board.x },
            { translateY: board.y },
            { scale },
            { translateX: MINI_MARGIN },
            { translateY: MINI_MARGIN },
          ]}
        >
          <MiniBoardShape />
        </Group>
      </Group>
      {pawns.map(pawn => (
        <Group
          key={pawn.seat}
          transform={[
            { translateX: pawn.x },
            { translateY: pawn.y },
            { scale: pawn.width / PAWN_VIEW.width },
          ]}
        >
          <PawnShape color={pawn.seat} />
        </Group>
      ))}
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
