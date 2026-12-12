import {
  Canvas,
  Circle,
  Group,
  Path,
  RadialGradient,
  Rect,
  RoundedRect,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { BOARD_LOOKS, colors, radii, sizes, type BoardLook } from '../../../core/design/tokens';
import { HOP_MS } from '../match/cues';
import type { LudoState } from '../engine/types';
import {
  BOARD_CELLS,
  SEAT_COLORS,
  TRACK,
  YARD_ORIGINS,
  cellFor,
  homeColumn,
  hopPath,
  yardSpot,
  type Cell,
  type SeatColor,
} from './geometry';

/** What the board draws; the RNG is not needed (and is hidden in online play). */
export type BoardState = Pick<LudoState, 'config' | 'seats' | 'tokens' | 'current'>;

export interface LudoBoardProps {
  readonly game: BoardState;
  readonly size: number;
  /** Tokens of the current player that may be tapped (highlighted). */
  readonly movableTokens: readonly number[];
  readonly onTokenPress: (token: number) => void;
  readonly tokenLabel: (player: number, token: number) => string;
  /** Colour of each seat (index = seat); defaults to red, green, yellow, blue. */
  readonly seatColors?: readonly SeatColor[];
  /** The seat drawn at the bottom-left, like the player's own corner in a real game. */
  readonly viewerSeat?: number;
  readonly look?: BoardLook;
  /**
   * Light up the home (yard) of the player whose turn it is, and dim the others, so everyone sees
   * whose turn it is at a glance (default on; off once the game is over).
   */
  readonly highlightTurn?: boolean;
}

const START_SQUARES = [0, 13, 26, 39];
const FRAME = 6;

const SEAT_LIGHT: Record<SeatColor, string> = {
  red: '#FF8A80',
  green: '#7BCB7F',
  yellow: '#FFE082',
  blue: '#7DB3F5',
};

interface PlacedToken {
  readonly key: string;
  readonly player: number;
  readonly token: number;
  readonly seat: number;
  readonly position: number;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

/** Rotation that brings `seat`'s yard (top-left for seat 0, clockwise) to the bottom-left. */
export function boardRotation(seat: number): number {
  return -90 * ((((seat % 4) + 4) % 4) + 1);
}

function starPath(cx: number, cy: number, r: number) {
  const builder = Skia.PathBuilder.Make();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    if (i === 0) {
      builder.moveTo(x, y);
    } else {
      builder.lineTo(x, y);
    }
  }
  return builder.close().build();
}

function triangle(points: readonly [number, number][], cell: number) {
  const builder = Skia.PathBuilder.Make();
  points.forEach(([x, y], i) =>
    i === 0 ? builder.moveTo(x * cell, y * cell) : builder.lineTo(x * cell, y * cell),
  );
  return builder.close().build();
}

const CENTER_TRIANGLES: readonly { seat: number; points: [number, number][] }[] = [
  {
    seat: 0,
    points: [
      [6, 6],
      [6, 9],
      [7.5, 7.5],
    ],
  },
  {
    seat: 1,
    points: [
      [6, 6],
      [9, 6],
      [7.5, 7.5],
    ],
  },
  {
    seat: 2,
    points: [
      [9, 6],
      [9, 9],
      [7.5, 7.5],
    ],
  },
  {
    seat: 3,
    points: [
      [6, 9],
      [9, 9],
      [7.5, 7.5],
    ],
  },
];

/** Spreads tokens that share a cell so each stays visible and tappable. */
function placeTokens(game: BoardState, cell: number): PlacedToken[] {
  const byCell = new Map<string, { player: number; token: number; position: number; at: Cell }[]>();
  game.tokens.forEach((row, player) =>
    row.forEach((position, token) => {
      const at = cellFor(game.seats[player] ?? 0, position, token);
      const key = `${at.x},${at.y}`;
      byCell.set(key, [...(byCell.get(key) ?? []), { player, token, position, at }]);
    }),
  );
  return [...byCell.values()].flatMap(group =>
    group.map(({ player, token, position, at }, i) => {
      const spread = (i - (group.length - 1) / 2) * cell * 0.24;
      return {
        key: `${player}-${token}`,
        player,
        token,
        seat: game.seats[player] ?? 0,
        position,
        cx: (at.x + 0.5) * cell + spread,
        cy: (at.y + 0.5) * cell,
        r: cell * (group.length > 1 ? 0.3 : 0.37),
      };
    }),
  );
}

/** One pawn. It hops square by square when its position changes (animated on the UI thread). */
function AnimatedToken({
  placed,
  cell,
  movable,
  pulse,
  name,
}: {
  placed: PlacedToken;
  cell: number;
  movable: boolean;
  pulse: SharedValue<number>;
  name: SeatColor;
}) {
  const cx = useSharedValue(placed.cx);
  const cy = useSharedValue(placed.cy);
  const hop = useSharedValue(0);
  const previous = useRef(placed.position);

  useEffect(() => {
    const from = previous.current;
    previous.current = placed.position;
    const steps =
      from === placed.position ? [] : hopPath(placed.seat, from, placed.position, placed.token);
    if (steps.length <= 1) {
      cx.value = withTiming(placed.cx, { duration: 280, easing: Easing.out(Easing.cubic) });
      cy.value = withTiming(placed.cy, { duration: 280, easing: Easing.out(Easing.cubic) });
      if (steps.length === 1) {
        hop.value = withSequence(
          withTiming(1, { duration: 140 }),
          withTiming(0, { duration: 140 }),
        );
      }
      return;
    }
    const center = (c: Cell, axis: 'x' | 'y') => (c[axis] + 0.5) * cell;
    const middle = steps.slice(0, -1);
    cx.value = withSequence(
      ...middle.map(c => withTiming(center(c, 'x'), { duration: HOP_MS })),
      withTiming(placed.cx, { duration: HOP_MS }),
    );
    cy.value = withSequence(
      ...middle.map(c => withTiming(center(c, 'y'), { duration: HOP_MS })),
      withTiming(placed.cy, { duration: HOP_MS }),
    );
    hop.value = withSequence(
      ...steps.flatMap(() => [
        withTiming(1, { duration: HOP_MS / 2 }),
        withTiming(0, { duration: HOP_MS / 2 }),
      ]),
    );
  }, [placed.position, placed.cx, placed.cy, placed.seat, placed.token, cell, cx, cy, hop]);

  const r = placed.r;
  const radius = useDerivedValue(() => r * (1 + 0.22 * hop.value));
  const body = useDerivedValue(() => radius.value * 0.8);
  const shadowX = useDerivedValue(() => cx.value + r * 0.18);
  const shadowY = useDerivedValue(() => cy.value + r * (0.28 + 0.35 * hop.value));
  const gradientCenter = useDerivedValue(() => vec(cx.value - r * 0.3, cy.value - r * 0.35));
  const shineX = useDerivedValue(() => cx.value - r * 0.3);
  const shineY = useDerivedValue(() => cy.value - r * 0.32);
  const ring = useDerivedValue(() => r * (1.35 + 0.22 * pulse.value));
  const ringOpacity = useDerivedValue(() => 0.55 + 0.45 * (1 - pulse.value));

  return (
    <Group>
      {movable && (
        <Circle cx={cx} cy={cy} r={ring} color={colors.highlight} opacity={ringOpacity} />
      )}
      <Circle cx={shadowX} cy={shadowY} r={r} color="rgba(43,29,20,0.28)" />
      <Circle cx={cx} cy={cy} r={radius} color={colors.seatDark[name]} />
      <Circle cx={cx} cy={cy} r={body}>
        <RadialGradient
          c={gradientCenter}
          r={r * 1.1}
          colors={[SEAT_LIGHT[name], colors.seat[name]]}
        />
      </Circle>
      <Circle cx={shineX} cy={shineY} r={r * 0.2} color="rgba(255,255,255,0.75)" />
    </Group>
  );
}

/** FR-03: the Ludo board, drawn with Skia; taps on movable tokens go through large targets. */
export function LudoBoard({
  game,
  size,
  movableTokens,
  onTokenPress,
  tokenLabel,
  seatColors = SEAT_COLORS,
  viewerSeat,
  look = BOARD_LOOKS.classic,
  highlightTurn = true,
}: LudoBoardProps) {
  const seatName = (seat: number): SeatColor => seatColors[seat] ?? SEAT_COLORS[seat] ?? 'red';
  const inner = size - 2 * FRAME;
  const cell = inner / BOARD_CELLS;
  const tokens = useMemo(() => placeTokens(game, cell), [game, cell]);
  const stars = useMemo(
    () =>
      game.config.safeSquares
        .filter(square => !START_SQUARES.includes(square))
        .map(square => TRACK[square] as Cell),
    [game.config.safeSquares],
  );
  const touch = Math.max(sizes.minTouch, cell);
  const pulse = useSharedValue(0);
  const turnGlow = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 650 }), -1, true);
    turnGlow.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [pulse, turnGlow]);
  const glowWidth = useDerivedValue(() => cell * (0.2 + 0.18 * turnGlow.value));
  const glowOpacity = useDerivedValue(() => 0.55 + 0.45 * turnGlow.value);
  const activeSeat = highlightTurn ? game.seats[game.current] : undefined;
  const activeYard = activeSeat === undefined ? undefined : YARD_ORIGINS[activeSeat];

  const isMovable = (t: PlacedToken) =>
    t.player === game.current && movableTokens.includes(t.token);
  // Movable tokens are drawn last so their glow sits on top of their neighbours.
  const ordered = [...tokens].sort((a, b) => Number(isMovable(a)) - Number(isMovable(b)));

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          backgroundColor: look.frame,
          borderColor: look.frameEdge,
          transform: [{ rotate: `${viewerSeat === undefined ? 0 : boardRotation(viewerSeat)}deg` }],
        },
      ]}
    >
      <Canvas style={{ width: inner, height: inner }}>
        <Rect x={0} y={0} width={inner} height={inner} color={look.cell} />
        {YARD_ORIGINS.map((origin, seat) => (
          <Group key={`yard-${seat}`}>
            <Rect
              x={origin.x * cell}
              y={origin.y * cell}
              width={6 * cell}
              height={6 * cell}
              color={colors.seat[seatName(seat)]}
            />
            <RoundedRect
              x={(origin.x + 0.8) * cell}
              y={(origin.y + 0.8) * cell}
              width={4.4 * cell}
              height={4.4 * cell}
              r={cell * 0.6}
              color={colors.surface}
            />
            {[0, 1, 2, 3].map(token => {
              const spot = yardSpot(seat, token);
              return (
                <Circle
                  key={`spot-${seat}-${token}`}
                  cx={(spot.x + 0.5) * cell}
                  cy={(spot.y + 0.5) * cell}
                  r={cell * 0.5}
                  color={SEAT_LIGHT[seatName(seat)]}
                  opacity={0.6}
                />
              );
            })}
          </Group>
        ))}
        {activeYard !== undefined &&
          YARD_ORIGINS.map((origin, seat) =>
            seat === activeSeat ? null : (
              <Rect
                key={`dim-${seat}`}
                x={origin.x * cell}
                y={origin.y * cell}
                width={6 * cell}
                height={6 * cell}
                color="rgba(255,253,248,0.32)"
              />
            ),
          )}
        {activeYard !== undefined && (
          <RoundedRect
            x={(activeYard.x + 0.18) * cell}
            y={(activeYard.y + 0.18) * cell}
            width={5.64 * cell}
            height={5.64 * cell}
            r={cell * 0.55}
            color={colors.highlight}
            style="stroke"
            strokeWidth={glowWidth}
            opacity={glowOpacity}
          />
        )}
        {TRACK.map((c, global) => {
          const startSeat = START_SQUARES.indexOf(global);
          return (
            <Group key={`track-${global}`}>
              <Rect
                x={c.x * cell}
                y={c.y * cell}
                width={cell}
                height={cell}
                color={startSeat >= 0 ? colors.seat[seatName(startSeat)] : look.cell}
              />
              <Rect
                x={c.x * cell}
                y={c.y * cell}
                width={cell}
                height={cell}
                color="rgba(43,29,20,0.5)"
                style="stroke"
                strokeWidth={1}
              />
            </Group>
          );
        })}
        {[0, 1, 2, 3].flatMap(seat =>
          homeColumn(seat).map((c, i) => (
            <Group key={`home-${seat}-${i}`}>
              <Rect
                x={c.x * cell}
                y={c.y * cell}
                width={cell}
                height={cell}
                color={colors.seat[seatName(seat)]}
              />
              <Rect
                x={c.x * cell}
                y={c.y * cell}
                width={cell}
                height={cell}
                color="rgba(43,29,20,0.35)"
                style="stroke"
                strokeWidth={1}
              />
            </Group>
          )),
        )}
        {stars.map(c => (
          <Path
            key={`star-${c.x}-${c.y}`}
            path={starPath((c.x + 0.5) * cell, (c.y + 0.5) * cell, cell * 0.4)}
            color={look.star}
          />
        ))}
        {CENTER_TRIANGLES.map(({ seat, points }) => (
          <Path
            key={`center-${seat}`}
            path={triangle(points, cell)}
            color={colors.seat[seatName(seat)]}
          />
        ))}
        <Circle cx={7.5 * cell} cy={7.5 * cell} r={cell * 0.5} color={colors.surface} />
        <Path path={starPath(7.5 * cell, 7.5 * cell, cell * 0.36)} color={colors.marigold} />
        {ordered.map(t => (
          <AnimatedToken
            key={t.key}
            placed={t}
            cell={cell}
            movable={isMovable(t)}
            pulse={pulse}
            name={seatName(t.seat)}
          />
        ))}
      </Canvas>
      {tokens.filter(isMovable).map(t => (
        <Pressable
          key={`press-${t.token}`}
          accessibilityRole="button"
          accessibilityLabel={tokenLabel(t.player, t.token)}
          onPress={() => onTokenPress(t.token)}
          testID={`token-${t.token}`}
          style={[
            styles.touch,
            {
              left: FRAME + t.cx - touch / 2,
              top: FRAME + t.cy - touch / 2,
              width: touch,
              height: touch,
            },
          ]}
        />
      ))}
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
  touch: { position: 'absolute', borderRadius: radii.round },
});
