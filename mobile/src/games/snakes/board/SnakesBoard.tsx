import {
  Canvas,
  Circle,
  DashPathEffect,
  Group,
  Line,
  Path,
  RadialGradient,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radii, type BoardLook } from '../../../core/design/tokens';
import type { SeatColor } from '../../ludo/board/geometry';
import type { Jump, SnakesConfig, SnakesEvent } from '../engine/types';
import { SNAKES_TIMING } from '../match/presets';
import { centerOf, SIZE, snakeCurve, spread, squareCell, walkOf, type Point } from './geometry';

export interface SnakesBoardProps {
  readonly config: SnakesConfig;
  readonly positions: readonly number[];
  readonly colors: readonly SeatColor[];
  /** The events of the last roll, to animate the walk and the jump. */
  readonly lastEvents: readonly SnakesEvent[];
  readonly size: number;
  readonly look: BoardLook;
  readonly startLabel: string;
}

const FRAME = 6;
/** The start tray under the grid, as a share of one square's height. */
const TRAY = 0.95;
/**
 * The board's height over its width: the 10 × 10 grid plus the start tray (a slight
 * overestimate, as the frame is left out of the tray's share).
 */
export const SNAKES_BOARD_RATIO = 1 + TRAY / SIZE;
/** Soft square colours, laid out diagonally like a painted cloth board. */
const CELL_COLORS = ['#FFE8A3', '#FFD3C4', '#D5EFC6', '#CFE2FF'];
const SNAKE_COLORS = ['#2E9E44', '#D9480F', '#7048E8', '#C2255C', '#1C7ED6', '#E8590C'];
const LIGHT: Record<SeatColor, string> = {
  red: '#FF8A80',
  green: '#7BCB7F',
  yellow: '#FFE082',
  blue: '#7DB3F5',
};

function ladderShape(ladder: Jump, cell: number) {
  const a = centerOf(ladder.from, cell);
  const b = centerOf(ladder.to, cell);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const half = cell * 0.2;
  const px = -uy * half;
  const py = ux * half;
  const rungs: [Point, Point][] = [];
  const gap = cell * 0.42;
  for (let d = gap * 0.6; d < length - gap * 0.3; d += gap) {
    const c = { x: a.x + ux * d, y: a.y + uy * d };
    rungs.push([
      { x: c.x + px, y: c.y + py },
      { x: c.x - px, y: c.y - py },
    ]);
  }
  return {
    left: [
      { x: a.x + px, y: a.y + py },
      { x: b.x + px, y: b.y + py },
    ] as [Point, Point],
    right: [
      { x: a.x - px, y: a.y - py },
      { x: b.x - px, y: b.y - py },
    ] as [Point, Point],
    rungs,
  };
}

function snakePath(snake: Jump, cell: number) {
  const [p0, p1, p2, p3] = snakeCurve(snake, cell);
  return Skia.PathBuilder.Make()
    .moveTo(p0.x, p0.y)
    .cubicTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y)
    .build();
}

function Snake({ snake, cell, color }: { snake: Jump; cell: number; color: string }) {
  const path = useMemo(() => snakePath(snake, cell), [snake, cell]);
  const [head, toward] = snakeCurve(snake, cell);
  const angle = Math.atan2(toward.y - head.y, toward.x - head.x);
  const back = { x: -Math.cos(angle), y: -Math.sin(angle) }; // the way the head faces
  const side = { x: -back.y, y: back.x };
  const r = cell * 0.24;
  const eye = (s: number) => ({
    x: head.x + back.x * r * 0.35 + side.x * r * 0.45 * s,
    y: head.y + back.y * r * 0.35 + side.y * r * 0.45 * s,
  });
  const tongueBase = { x: head.x + back.x * r, y: head.y + back.y * r };
  const tongueTip = { x: head.x + back.x * r * 1.9, y: head.y + back.y * r * 1.9 };
  const tail = centerOf(snake.to, cell);
  return (
    <Group>
      <Path
        path={path}
        style="stroke"
        strokeWidth={cell * 0.34}
        strokeCap="round"
        color="rgba(43,29,20,0.35)"
        transform={[{ translateX: cell * 0.04 }, { translateY: cell * 0.06 }]}
      />
      <Path path={path} style="stroke" strokeWidth={cell * 0.3} strokeCap="round" color={color} />
      <Path
        path={path}
        style="stroke"
        strokeWidth={cell * 0.12}
        strokeCap="round"
        color="rgba(255,255,255,0.45)"
      >
        <DashPathEffect intervals={[cell * 0.14, cell * 0.18]} />
      </Path>
      <Circle cx={tail.x} cy={tail.y} r={cell * 0.08} color={color} />
      <Line
        p1={vec(tongueBase.x, tongueBase.y)}
        p2={vec(tongueTip.x, tongueTip.y)}
        color="#D6336C"
        strokeWidth={cell * 0.05}
      />
      <Circle cx={head.x} cy={head.y} r={r} color={color} />
      <Circle
        cx={head.x}
        cy={head.y}
        r={r}
        color="rgba(43,29,20,0.5)"
        style="stroke"
        strokeWidth={1.5}
      />
      {[1, -1].map(s => {
        const e = eye(s);
        return (
          <Group key={s}>
            <Circle cx={e.x} cy={e.y} r={r * 0.3} color="#FFFFFF" />
            <Circle
              cx={e.x + back.x * r * 0.08}
              cy={e.y + back.y * r * 0.08}
              r={r * 0.15}
              color="#1A1A1A"
            />
          </Group>
        );
      })}
    </Group>
  );
}

function Ladder({ ladder, cell }: { ladder: Jump; cell: number }) {
  const shape = useMemo(() => ladderShape(ladder, cell), [ladder, cell]);
  const rail = cell * 0.09;
  return (
    <Group>
      {[shape.left, shape.right].map(([p1, p2], i) => (
        <Group key={i}>
          <Line
            p1={vec(p1.x + 2, p1.y + 3)}
            p2={vec(p2.x + 2, p2.y + 3)}
            color="rgba(43,29,20,0.3)"
            strokeWidth={rail}
            strokeCap="round"
          />
          <Line
            p1={vec(p1.x, p1.y)}
            p2={vec(p2.x, p2.y)}
            color="#8B5A2B"
            strokeWidth={rail}
            strokeCap="round"
          />
          <Line
            p1={vec(p1.x, p1.y)}
            p2={vec(p2.x, p2.y)}
            color="#C08A52"
            strokeWidth={rail * 0.35}
            strokeCap="round"
          />
        </Group>
      ))}
      {shape.rungs.map(([p1, p2], i) => (
        <Line
          key={i}
          p1={vec(p1.x, p1.y)}
          p2={vec(p2.x, p2.y)}
          color="#A86B32"
          strokeWidth={rail * 0.8}
          strokeCap="round"
        />
      ))}
    </Group>
  );
}

interface Placed {
  readonly player: number;
  readonly target: Point;
  /** Pixel points of this roll's walk (and jump), empty if the token did not move. */
  readonly walk: Point[];
  readonly jumped: boolean;
}

function AnimatedToken({
  placed,
  r,
  color,
  walkKey,
}: {
  placed: Placed;
  r: number;
  color: SeatColor;
  walkKey: unknown;
}) {
  const cx = useSharedValue(placed.target.x);
  const cy = useSharedValue(placed.target.y);
  const hop = useSharedValue(0);
  const lastKey = useRef(walkKey);

  useEffect(() => {
    const fresh = lastKey.current !== walkKey;
    lastKey.current = walkKey;
    const walk = fresh ? placed.walk : [];
    if (walk.length === 0) {
      cx.value = withTiming(placed.target.x, { duration: 250 });
      cy.value = withTiming(placed.target.y, { duration: 250 });
      return;
    }
    const durations = walk.map((_, i) =>
      placed.jumped && i === walk.length - 1 ? SNAKES_TIMING.jumpMs : SNAKES_TIMING.stepMs,
    );
    const ease = { easing: Easing.inOut(Easing.quad) };
    const points = [...walk.slice(0, -1), placed.target];
    cx.value = withSequence(
      ...points.map((p, i) => withTiming(p.x, { duration: durations[i], ...ease })),
    );
    cy.value = withSequence(
      ...points.map((p, i) => withTiming(p.y, { duration: durations[i], ...ease })),
    );
    hop.value = withSequence(
      ...durations.flatMap(d => [
        withTiming(1, { duration: d / 2 }),
        withTiming(0, { duration: d / 2 }),
      ]),
    );
  }, [walkKey, placed, cx, cy, hop]);

  const radius = useDerivedValue(() => r * (1 + 0.25 * hop.value));
  const body = useDerivedValue(() => radius.value * 0.8);
  const shadowX = useDerivedValue(() => cx.value + r * 0.18);
  const shadowY = useDerivedValue(() => cy.value + r * (0.3 + 0.4 * hop.value));
  const shine = useDerivedValue(() => vec(cx.value - r * 0.3, cy.value - r * 0.35));
  const shineX = useDerivedValue(() => cx.value - r * 0.3);
  const shineY = useDerivedValue(() => cy.value - r * 0.32);

  return (
    <Group>
      <Circle cx={shadowX} cy={shadowY} r={r} color="rgba(43,29,20,0.3)" />
      <Circle cx={cx} cy={cy} r={radius} color={colors.seatDark[color]} />
      <Circle cx={cx} cy={cy} r={body}>
        <RadialGradient c={shine} r={r * 1.1} colors={[LIGHT[color], colors.seat[color]]} />
      </Circle>
      <Circle cx={shineX} cy={shineY} r={r * 0.2} color="rgba(255,255,255,0.8)" />
    </Group>
  );
}

/** FR-05: the Snakes & Ladders board; tokens walk square by square, then climb or slide. */
export function SnakesBoard({
  config,
  positions,
  colors: seatColors,
  lastEvents,
  size,
  look,
  startLabel,
}: SnakesBoardProps) {
  const inner = size - 2 * FRAME;
  const cell = inner / SIZE;
  const tray = cell * TRAY;

  const placed = useMemo<Placed[]>(() => {
    const groups = new Map<number, number[]>();
    positions.forEach((square, player) =>
      groups.set(square, [...(groups.get(square) ?? []), player]),
    );
    const waiting = positions.flatMap((square, player) => (square === 0 ? [player] : []));
    return positions.map((square, player) => {
      let target: Point;
      if (square === 0) {
        target = { x: cell * (1.9 + waiting.indexOf(player) * 0.85), y: inner + tray / 2 };
      } else {
        const group = groups.get(square) ?? [player];
        const center = centerOf(square, cell);
        const offset = spread(group.indexOf(player), group.length, cell);
        target = { x: center.x + offset.x, y: center.y + offset.y };
      }
      const walk = walkOf(lastEvents, player).map(s => centerOf(s, cell));
      const jumped = lastEvents.some(
        e => (e.type === 'climbed' || e.type === 'bitten') && e.player === player,
      );
      return { player, target, walk, jumped };
    });
  }, [positions, lastEvents, cell, inner, tray]);

  const cells = useMemo(
    () =>
      Array.from({ length: 100 }, (_, i) => {
        const square = i + 1;
        const c = squareCell(square);
        return { square, ...c, color: CELL_COLORS[(c.x + c.y) % CELL_COLORS.length] };
      }),
    [],
  );

  return (
    <View
      style={[
        styles.frame,
        { width: size, backgroundColor: look.frame, borderColor: look.frameEdge },
      ]}
    >
      <View style={{ width: inner, height: inner + tray }}>
        {cells.map(c => (
          <View
            key={c.square}
            style={[
              styles.cell,
              {
                left: c.x * cell,
                top: c.y * cell,
                width: cell,
                height: cell,
                backgroundColor: c.square === 100 ? colors.marigold : c.color,
              },
            ]}
          >
            <Text style={[styles.number, { fontSize: Math.max(8, cell * 0.26) }]}>
              {c.square === 100 ? '👑' : c.square}
            </Text>
          </View>
        ))}
        <View style={[styles.tray, { top: inner, height: tray, backgroundColor: look.cell }]}>
          <Text style={[styles.trayLabel, { fontSize: Math.max(9, cell * 0.24) }]}>
            {startLabel}
          </Text>
        </View>
        <Canvas style={[StyleSheet.absoluteFill, { width: inner, height: inner + tray }]}>
          {config.ladders.map(ladder => (
            <Ladder key={`l-${ladder.from}`} ladder={ladder} cell={cell} />
          ))}
          {config.snakes.map((snake, i) => (
            <Snake
              key={`s-${snake.from}`}
              snake={snake}
              cell={cell}
              color={SNAKE_COLORS[i % SNAKE_COLORS.length] ?? '#2E9E44'}
            />
          ))}
          {placed.map(p => (
            <AnimatedToken
              key={p.player}
              placed={p}
              r={cell * 0.3}
              color={seatColors[p.player] ?? 'red'}
              walkKey={lastEvents}
            />
          ))}
        </Canvas>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    padding: FRAME - 2,
    borderWidth: 2,
    borderRadius: radii.s,
    elevation: 6,
  },
  cell: {
    position: 'absolute',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(43,29,20,0.25)',
    paddingLeft: 2,
  },
  number: { fontFamily: fonts.bold, color: 'rgba(43,29,20,0.55)' },
  tray: {
    position: 'absolute',
    left: 0,
    right: 0,
    justifyContent: 'center',
    paddingLeft: 6,
    borderTopWidth: 2,
    borderColor: 'rgba(43,29,20,0.35)',
  },
  trayLabel: { fontFamily: fonts.extrabold, color: colors.inkMuted },
});
