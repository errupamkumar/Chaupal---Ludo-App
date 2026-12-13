import {
  Canvas,
  Group,
  Oval,
  Path,
  Rect,
  RoundedRect,
  Skia,
  type SkPath,
} from '@shopify/react-native-skia';
import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { PawnShape } from '../../../core/design/Goti';
import {
  BOARD_LOOKS,
  colors,
  fonts,
  radii,
  sizes,
  type BoardLook,
} from '../../../core/design/tokens';
import { HOP_MS } from '../match/cues';
import type { LudoState } from '../engine/types';
import {
  boardRotation,
  CORNER_ORIGINS,
  cornerOf,
  hopCentres,
  INNER_YARD,
  NAME_BAND,
  placePawns,
  type PlacedPawn,
} from './boardView';
import {
  BOARD_CELLS,
  SEAT_COLORS,
  TRACK,
  YARD_ORIGINS,
  homeColumn,
  type Cell,
  type SeatColor,
} from './geometry';

export { boardRotation } from './boardView';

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
   * Show whose turn it is on the board: that player's home in full colour with a glowing edge, the
   * others a little faded (default on; off once the game is over).
   */
  readonly highlightTurn?: boolean;
  /** Each seat's player name, written inside their home (index = seat; null for an empty seat). */
  readonly seatNames?: readonly (string | null)[];
}

const START_SQUARES = [0, 13, 26, 39];
const FRAME = 6;
const INK = colors.ink;
/** The pawn art is drawn for a 22-unit square (docs/redesign); its base sits 7.5 below the centre. */
const ART_CELL = 22;
const BASE_DROP = 7.5;
const PAWN_SCALE = 0.92;

interface ArtPaths {
  readonly plain: SkPath;
  readonly grid: SkPath;
  readonly colour: Record<SeatColor, SkPath>;
  readonly stars: SkPath;
  readonly triangleEdges: SkPath;
  readonly homeEdges: SkPath;
}

function starPoints(cx: number, cy: number, r: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
}

const TRIANGLES: readonly { seat: number; points: readonly [number, number][] }[] = [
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

/** The board art as a few paths (one per colour), in board pixels before turning. */
function buildArt(cell: number, seatName: (seat: number) => SeatColor, stars: readonly Cell[]) {
  const make = () => Skia.PathBuilder.Make();
  const plain = make();
  const grid = make();
  const colour = Object.fromEntries(SEAT_COLORS.map(c => [c, make()])) as Record<
    SeatColor,
    ReturnType<typeof make>
  >;
  const rect = (c: Cell) => Skia.XYWHRect(c.x * cell, c.y * cell, cell, cell);
  TRACK.forEach((c, global) => {
    const start = START_SQUARES.indexOf(global);
    (start >= 0 ? colour[seatName(start)] : plain).addRect(rect(c));
    grid.addRect(rect(c));
  });
  for (const seat of [0, 1, 2, 3]) {
    for (const c of homeColumn(seat)) {
      colour[seatName(seat)].addRect(rect(c));
      grid.addRect(rect(c));
    }
  }
  const triangleEdges = make();
  for (const { seat, points } of TRIANGLES) {
    const pts = points.map(([x, y]) => ({ x: x * cell, y: y * cell }));
    colour[seatName(seat)].addPoly(pts, true);
    triangleEdges.addPoly(pts, true);
  }
  const starPath = make();
  for (const c of stars) {
    starPath.addPoly(starPoints((c.x + 0.5) * cell, (c.y + 0.5) * cell, cell * 0.38), true);
  }
  const homeEdges = make();
  for (const origin of YARD_ORIGINS) {
    homeEdges.addRect(Skia.XYWHRect(origin.x * cell, origin.y * cell, 6 * cell, 6 * cell));
  }
  return {
    plain: plain.build(),
    grid: grid.build(),
    colour: Object.fromEntries(SEAT_COLORS.map(c => [c, colour[c].build()])) as Record<
      SeatColor,
      SkPath
    >,
    stars: starPath.build(),
    triangleEdges: triangleEdges.build(),
    homeEdges: homeEdges.build(),
  } satisfies ArtPaths;
}

/**
 * The turning part of the board: track, coloured lanes, stars, the centre and the homes' colour.
 * Memoised, so a move redraws only the pawns.
 */
const BoardArt = memo(function BoardArtLayer({
  inner,
  cell,
  degrees,
  look,
  seatColors,
  stars,
  activeSeat,
}: {
  inner: number;
  cell: number;
  degrees: number;
  look: BoardLook;
  seatColors: readonly SeatColor[];
  stars: readonly Cell[];
  activeSeat: number | undefined;
}) {
  const seatName = (seat: number): SeatColor => seatColors[seat] ?? SEAT_COLORS[seat] ?? 'red';
  const art = useMemo(
    () => buildArt(cell, s => seatColors[s] ?? SEAT_COLORS[s] ?? 'red', stars),
    [cell, seatColors, stars],
  );
  return (
    <Group
      origin={{ x: inner / 2, y: inner / 2 }}
      transform={[{ rotate: (degrees * Math.PI) / 180 }]}
    >
      {YARD_ORIGINS.map((origin, seat) => (
        <Rect
          key={`yard-${seat}`}
          x={origin.x * cell}
          y={origin.y * cell}
          width={6 * cell}
          height={6 * cell}
          color={colors.seat[seatName(seat)]}
          // Homes whose turn it is not are a little faded (72%), like the prototype.
          opacity={activeSeat === undefined || activeSeat === seat ? 1 : 0.72}
        />
      ))}
      <Path path={art.plain} color={look.cell} />
      {SEAT_COLORS.map(c => (
        <Path key={`c-${c}`} path={art.colour[c]} color={colors.seat[c]} />
      ))}
      <Path path={art.grid} style="stroke" strokeWidth={1} color="rgba(43,29,20,0.45)" />
      <Path path={art.triangleEdges} style="stroke" strokeWidth={1.5} color={INK} />
      <Path path={art.homeEdges} style="stroke" strokeWidth={2} color={INK} />
      <Path path={art.stars} color={look.star} />
      <Path path={art.stars} style="stroke" strokeWidth={1} color={INK} />
    </Group>
  );
});

/** The upright inner squares of the four homes, with their four waiting spots. */
const Yards = memo(function YardsLayer({
  cell,
  cornerColors,
}: {
  cell: number;
  cornerColors: readonly (SeatColor | null)[];
}) {
  return (
    <Group>
      {CORNER_ORIGINS.map((origin, corner) => {
        const colour = cornerColors[corner];
        const x = (origin.x + INNER_YARD.x) * cell;
        const y = (origin.y + INNER_YARD.y) * cell;
        const side = INNER_YARD.size * cell;
        return (
          <Group key={`inner-${corner}`}>
            <RoundedRect
              x={x}
              y={y}
              width={side}
              height={side}
              r={cell * 0.55}
              color={colors.surface}
            />
            <RoundedRect
              x={x}
              y={y}
              width={side}
              height={side}
              r={cell * 0.55}
              style="stroke"
              strokeWidth={2}
              color={INK}
            />
            {colour
              ? [0, 1, 2, 3].map(token => {
                  const dx = token % 2 === 0 ? 2 : 4;
                  const dy = token < 2 ? 1.75 : 3.75;
                  return (
                    <Oval
                      key={`spot-${corner}-${token}`}
                      rect={{
                        x: (origin.x + dx - 0.5) * cell,
                        y: (origin.y + dy - 0.5) * cell,
                        width: cell,
                        height: cell,
                      }}
                      color={colors.seat[colour]}
                      opacity={0.22}
                    />
                  );
                })
              : null}
          </Group>
        );
      })}
    </Group>
  );
});

/** The pulsing yellow ring at the base of a pawn that may be moved. */
function MovableRing({
  x,
  y,
  cell,
  pulse,
}: {
  x: number;
  y: number;
  cell: number;
  pulse: SharedValue<number>;
}) {
  const k = cell / ART_CELL;
  const width = useDerivedValue(() => k * (2.5 + 3 * pulse.value));
  return (
    <Group>
      <Oval
        rect={{ x: x - 12 * k, y: y + 6 * k - 5.5 * k, width: 24 * k, height: 11 * k }}
        color="rgba(255,225,77,0.6)"
      />
      <Oval
        rect={{ x: x - 12 * k, y: y + 6 * k - 5.5 * k, width: 24 * k, height: 11 * k }}
        color={colors.marigold}
        style="stroke"
        strokeWidth={width}
      />
    </Group>
  );
}

/** One standing pawn. It hops square by square when its position changes (on the UI thread). */
function AnimatedPawn({
  placed,
  cell,
  viewerSeat,
  color,
}: {
  placed: PlacedPawn;
  cell: number;
  viewerSeat: number | undefined;
  color: SeatColor;
}) {
  const px = placed.x * cell;
  const py = placed.y * cell;
  const cx = useSharedValue(px);
  const cy = useSharedValue(py);
  const lift = useSharedValue(0);
  const previous = useRef(placed.position);

  useEffect(() => {
    const from = previous.current;
    previous.current = placed.position;
    const steps =
      from === placed.position
        ? []
        : hopCentres(placed.seat, from, placed.position, placed.token, viewerSeat);
    if (steps.length <= 1) {
      cx.value = withTiming(px, { duration: 280, easing: Easing.out(Easing.cubic) });
      cy.value = withTiming(py, { duration: 280, easing: Easing.out(Easing.cubic) });
      if (steps.length === 1) {
        lift.value = withSequence(
          withTiming(1, { duration: 140 }),
          withTiming(0, { duration: 140 }),
        );
      }
      return;
    }
    const middle = steps.slice(0, -1);
    cx.value = withSequence(
      ...middle.map(c => withTiming(c.x * cell, { duration: HOP_MS })),
      withTiming(px, { duration: HOP_MS }),
    );
    cy.value = withSequence(
      ...middle.map(c => withTiming(c.y * cell, { duration: HOP_MS })),
      withTiming(py, { duration: HOP_MS }),
    );
    lift.value = withSequence(
      ...steps.flatMap(() => [
        withTiming(1, { duration: HOP_MS / 2 }),
        withTiming(0, { duration: HOP_MS / 2 }),
      ]),
    );
  }, [placed.position, placed.seat, placed.token, px, py, cell, viewerSeat, cx, cy, lift]);

  const k = (cell / ART_CELL) * PAWN_SCALE * placed.scale;
  const drop = (cell / ART_CELL) * BASE_DROP;
  const transform = useDerivedValue(() => [
    { translateX: cx.value },
    { translateY: cy.value + drop - lift.value * cell * 0.35 },
    { scale: k },
  ]);
  return (
    <Group transform={transform}>
      <PawnShape color={color} />
    </Group>
  );
}

/**
 * FR-03: the Ludo board, drawn with Skia (redesign round 2). The board turns so the viewer's home
 * is at the bottom-left; the pawns stand upright on the screen and the lower ones draw over the
 * ones behind them. Each home shows its player's name. Taps on movable pawns go through large
 * targets placed over them.
 */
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
  seatNames,
}: LudoBoardProps) {
  const seatName = (seat: number): SeatColor => seatColors[seat] ?? SEAT_COLORS[seat] ?? 'red';
  const inner = size - 2 * FRAME;
  const cell = inner / BOARD_CELLS;
  const degrees = viewerSeat === undefined ? 0 : boardRotation(viewerSeat);
  const reduced = useReducedMotion();
  const pawns = useMemo(
    () => placePawns(game.tokens, game.seats, viewerSeat),
    [game.tokens, game.seats, viewerSeat],
  );
  const stars = useMemo(
    () =>
      game.config.safeSquares
        .filter(square => !START_SQUARES.includes(square))
        .map(square => TRACK[square] as Cell),
    [game.config.safeSquares],
  );
  const playing = new Set(game.seats);
  const cornerSeat = (corner: number) =>
    [0, 1, 2, 3].find(seat => cornerOf(seat, viewerSeat) === corner) ?? corner;
  const cornerColors = useMemo(
    () =>
      [0, 1, 2, 3].map(corner => {
        const seat = [0, 1, 2, 3].find(s => cornerOf(s, viewerSeat) === corner) ?? corner;
        return seatColors[seat] ?? SEAT_COLORS[seat] ?? null;
      }),
    [seatColors, viewerSeat],
  );
  const activeSeat = highlightTurn ? game.seats[game.current] : undefined;
  const activeCorner = activeSeat === undefined ? undefined : cornerOf(activeSeat, viewerSeat);

  // Movable pawns pulse; the active home's edge breathes. Both stop under reduced motion.
  const pulse = useSharedValue(0);
  const glow = useSharedValue(0);
  const anyMovable = movableTokens.length > 0;
  useEffect(() => {
    if (reduced || !anyMovable) {
      cancelAnimation(pulse);
      pulse.value = 0;
      return undefined;
    }
    pulse.value = withRepeat(withTiming(1, { duration: 500 }), -1, true);
    return () => cancelAnimation(pulse);
  }, [reduced, anyMovable, pulse]);
  useEffect(() => {
    if (reduced || activeCorner === undefined) {
      cancelAnimation(glow);
      glow.value = 1;
      return undefined;
    }
    glow.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => cancelAnimation(glow);
  }, [reduced, activeCorner, glow]);
  const glowWidth = useDerivedValue(() => cell * (0.16 + 0.14 * glow.value));
  const glowOpacity = useDerivedValue(() => 0.6 + 0.4 * glow.value);

  const isMovable = (p: PlacedPawn) => p.player === game.current && movableTokens.includes(p.token);
  const touch = Math.max(sizes.minTouch, cell * 1.3);
  const activeOrigin = activeCorner === undefined ? undefined : CORNER_ORIGINS[activeCorner];

  return (
    <View
      style={[
        styles.frame,
        { width: size, height: size, backgroundColor: look.frame, borderColor: look.frameEdge },
      ]}
    >
      <Canvas style={{ width: inner, height: inner }}>
        <BoardArt
          inner={inner}
          cell={cell}
          degrees={degrees}
          look={look}
          seatColors={seatColors}
          stars={stars}
          activeSeat={activeSeat}
        />
        <Yards cell={cell} cornerColors={cornerColors} />
        {activeOrigin ? (
          <RoundedRect
            x={(activeOrigin.x + 0.16) * cell}
            y={(activeOrigin.y + 0.16) * cell}
            width={5.68 * cell}
            height={5.68 * cell}
            r={cell * 0.5}
            color={colors.highlight}
            style="stroke"
            strokeWidth={glowWidth}
            opacity={glowOpacity}
          />
        ) : null}
        {pawns.filter(isMovable).map(p => (
          <MovableRing
            key={`ring-${p.key}`}
            x={p.x * cell}
            y={p.y * cell}
            cell={cell}
            pulse={pulse}
          />
        ))}
        {pawns.map(p => (
          <AnimatedPawn
            key={p.key}
            placed={p}
            cell={cell}
            viewerSeat={viewerSeat}
            color={seatName(p.seat)}
          />
        ))}
      </Canvas>
      {CORNER_ORIGINS.map((origin, corner) => {
        const seat = cornerSeat(corner);
        const label = playing.has(seat) ? seatNames?.[seat] : null;
        if (!label) {
          return null;
        }
        const colour = seatName(seat);
        return (
          <View
            key={`name-${corner}`}
            pointerEvents="none"
            style={[
              styles.nameBand,
              {
                left: FRAME + origin.x * cell,
                top: FRAME + (origin.y + NAME_BAND.y) * cell,
                width: 6 * cell,
                height: NAME_BAND.height * cell,
              },
            ]}
          >
            <Text
              style={[
                styles.name,
                {
                  fontSize: Math.max(10, Math.min(15, cell * 0.56)),
                  lineHeight: Math.max(13, Math.min(20, cell * 0.74)),
                  color: colour === 'yellow' ? INK : colors.inkOnDark,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {label}
            </Text>
          </View>
        );
      })}
      {pawns.filter(isMovable).map(p => (
        // The pawn stands up from its square, so its target is centred a little above the square.
        <Pressable
          key={`press-${p.token}`}
          accessibilityRole="button"
          accessibilityLabel={tokenLabel(p.player, p.token)}
          onPress={() => onTokenPress(p.token)}
          testID={`token-${p.token}`}
          style={[
            styles.touch,
            {
              left: FRAME + p.x * cell - touch / 2,
              top: FRAME + (p.y - 0.2) * cell - touch / 2,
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
    borderRadius: radii.s + 4,
    elevation: 6,
  },
  nameBand: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.bold, textAlign: 'center', paddingHorizontal: 4 },
  touch: { position: 'absolute', borderRadius: radii.round },
});
