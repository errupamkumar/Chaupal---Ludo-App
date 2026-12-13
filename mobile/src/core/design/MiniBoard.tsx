import { Canvas, Group, Path, RoundedRect, Skia, type SkPath } from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import {
  centreTriangles,
  MINI_CELL,
  MINI_HOMES,
  MINI_MARGIN,
  MINI_SIZE,
  MINI_STARS,
  MINI_VIEW,
  miniCells,
  starPoints,
} from './boardArt';
import type { PawnColor } from './gotiArt';
import { colors } from './tokens';

/** Colours of a mini board: the frame, its outline, the plain cells and the safe stars. */
export interface MiniBoardLook {
  readonly frame: string;
  readonly frameEdge: string;
  readonly cell: string;
  readonly star: string;
}

/** The redesign's board: a wooden frame round parchment cells. */
export const MINI_CLASSIC: MiniBoardLook = {
  frame: '#7A4A26',
  frameEdge: colors.ink,
  cell: colors.surface,
  star: colors.marigold,
};

const SEATS: readonly PawnColor[] = ['red', 'green', 'yellow', 'blue'];
const INK = colors.ink;

interface MiniPaths {
  readonly plain: SkPath;
  readonly seatCells: Record<PawnColor, SkPath>;
  readonly grid: SkPath;
  readonly homes: Record<PawnColor, SkPath>;
  readonly homeEdges: SkPath;
  readonly yards: SkPath;
  readonly spots: Record<PawnColor, SkPath>;
  readonly triangles: Record<PawnColor, SkPath>;
  readonly triangleEdges: SkPath;
  readonly stars: SkPath;
}

function buildPaths(): MiniPaths {
  const s = MINI_CELL;
  const plain = Skia.PathBuilder.Make();
  const grid = Skia.PathBuilder.Make();
  const seatCells = {} as Record<PawnColor, ReturnType<typeof Skia.PathBuilder.Make>>;
  const homes = {} as Record<PawnColor, ReturnType<typeof Skia.PathBuilder.Make>>;
  const spots = {} as Record<PawnColor, ReturnType<typeof Skia.PathBuilder.Make>>;
  const triangles = {} as Record<PawnColor, ReturnType<typeof Skia.PathBuilder.Make>>;
  for (const seat of SEATS) {
    seatCells[seat] = Skia.PathBuilder.Make();
    homes[seat] = Skia.PathBuilder.Make();
    spots[seat] = Skia.PathBuilder.Make();
    triangles[seat] = Skia.PathBuilder.Make();
  }
  for (const cell of miniCells()) {
    const rect = Skia.XYWHRect(cell.col * s, cell.row * s, s, s);
    (cell.seat ? seatCells[cell.seat] : plain).addRect(rect);
    grid.addRect(rect);
  }
  const homeEdges = Skia.PathBuilder.Make();
  const yards = Skia.PathBuilder.Make();
  for (const { row, col, seat } of MINI_HOMES) {
    const home = Skia.XYWHRect(col * s, row * s, 6 * s, 6 * s);
    homes[seat].addRect(home);
    homeEdges.addRect(home);
    yards.addRRect(
      Skia.RRectXY(Skia.XYWHRect((col + 1) * s, (row + 0.75) * s, 4 * s, 4 * s), 12, 12),
    );
    for (const [dr, dc] of [
      [2, 2],
      [2, 4],
      [4, 2],
      [4, 4],
    ] as const) {
      spots[seat].addCircle((col + dc) * s, (row + dr - 0.25) * s, 11);
    }
  }
  const triangleEdges = Skia.PathBuilder.Make();
  for (const { seat, points } of centreTriangles()) {
    triangles[seat].addPoly(points, true);
    triangleEdges.addPoly(points, true);
  }
  const stars = Skia.PathBuilder.Make();
  for (const [row, col] of MINI_STARS) {
    stars.addPoly(starPoints(row, col), true);
  }
  const done = (paths: Record<PawnColor, ReturnType<typeof Skia.PathBuilder.Make>>) =>
    Object.fromEntries(SEATS.map(seat => [seat, paths[seat].build()])) as Record<PawnColor, SkPath>;
  return {
    plain: plain.build(),
    seatCells: done(seatCells),
    grid: grid.build(),
    homes: done(homes),
    homeEdges: homeEdges.build(),
    yards: yards.build(),
    spots: done(spots),
    triangles: done(triangles),
    triangleEdges: triangleEdges.build(),
    stars: stars.build(),
  };
}

/**
 * The mini board's shapes in board units (the 15 × 15 grid spans 0–330; the frame reaches −6),
 * for use inside any Skia canvas: wrap it in a Group that places, scales or tilts it. About twenty
 * draw calls in all, cheap enough for 2 GB phones.
 */
export function MiniBoardShape({ look = MINI_CLASSIC }: { look?: MiniBoardLook }) {
  const paths = useMemo(buildPaths, []);
  return (
    <Group>
      <RoundedRect
        x={-6}
        y={-6}
        width={MINI_SIZE + 12}
        height={MINI_SIZE + 12}
        r={14}
        color={look.frame}
      />
      <RoundedRect
        x={-6}
        y={-6}
        width={MINI_SIZE + 12}
        height={MINI_SIZE + 12}
        r={14}
        style="stroke"
        strokeWidth={3}
        color={look.frameEdge}
      />
      <Path path={paths.plain} color={look.cell} />
      {SEATS.map(seat => (
        <Path key={`c-${seat}`} path={paths.seatCells[seat]} color={colors.seat[seat]} />
      ))}
      <Path path={paths.grid} style="stroke" strokeWidth={1} color="rgba(43,29,20,0.35)" />
      {SEATS.map(seat => (
        <Path key={`h-${seat}`} path={paths.homes[seat]} color={colors.seat[seat]} />
      ))}
      <Path path={paths.homeEdges} style="stroke" strokeWidth={2} color={INK} />
      <Path path={paths.yards} color={colors.surface} />
      <Path path={paths.yards} style="stroke" strokeWidth={2} color={INK} />
      {SEATS.map(seat => (
        <Path key={`s-${seat}`} path={paths.spots[seat]} color={colors.seat[seat]} opacity={0.22} />
      ))}
      {SEATS.map(seat => (
        <Path key={`t-${seat}`} path={paths.triangles[seat]} color={colors.seat[seat]} />
      ))}
      <Path path={paths.triangleEdges} style="stroke" strokeWidth={1.5} color={INK} />
      <Path path={paths.stars} color={look.star} />
      <Path path={paths.stars} style="stroke" strokeWidth={1} color={INK} />
    </Group>
  );
}

/**
 * A flat mini board on its own canvas, `size` dp square (Settings board looks). Decorative: the
 * words beside it name the look.
 */
export function MiniBoard({ size, look }: { size: number; look?: MiniBoardLook }) {
  const scale = size / MINI_VIEW;
  return (
    <View
      style={{ width: size, height: size }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Canvas style={{ width: size, height: size }} pointerEvents="none">
        <Group transform={[{ scale }, { translateX: MINI_MARGIN }, { translateY: MINI_MARGIN }]}>
          <MiniBoardShape look={look} />
        </Group>
      </Canvas>
    </View>
  );
}
