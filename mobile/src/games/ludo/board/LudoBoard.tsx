import { Canvas, Circle, Group, Path, Rect, RoundedRect, Skia } from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, sizes } from '../../../core/design/tokens';
import type { LudoState } from '../engine/types';
import {
  BOARD_CELLS,
  SEAT_COLORS,
  TRACK,
  YARD_ORIGINS,
  cellFor,
  homeColumn,
  type Cell,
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
}

const START_SQUARES = [0, 13, 26, 39];

interface PlacedToken {
  readonly player: number;
  readonly token: number;
  readonly color: string;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

function seatColor(seat: number): string {
  return colors.seat[SEAT_COLORS[seat] ?? 'red'];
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

/** Spreads tokens that share a cell so each stays visible and tappable. */
function placeTokens(game: BoardState, cell: number): PlacedToken[] {
  const byCell = new Map<string, { player: number; token: number; at: Cell }[]>();
  game.tokens.forEach((row, player) =>
    row.forEach((position, token) => {
      const at = cellFor(game.seats[player] ?? 0, position, token);
      const key = `${at.x},${at.y}`;
      byCell.set(key, [...(byCell.get(key) ?? []), { player, token, at }]);
    }),
  );
  return [...byCell.values()].flatMap(group =>
    group.map(({ player, token, at }, i) => {
      const spread = (i - (group.length - 1) / 2) * cell * 0.22;
      return {
        player,
        token,
        color: seatColor(game.seats[player] ?? 0),
        cx: (at.x + 0.5) * cell + spread,
        cy: (at.y + 0.5) * cell,
        r: cell * (group.length > 1 ? 0.3 : 0.38),
      };
    }),
  );
}

/** FR-03: the Ludo board, drawn with Skia; taps on movable tokens go through large targets. */
export function LudoBoard({ game, size, movableTokens, onTokenPress, tokenLabel }: LudoBoardProps) {
  const cell = size / BOARD_CELLS;
  const tokens = useMemo(() => placeTokens(game, cell), [game, cell]);
  const stars = useMemo(
    () =>
      game.config.safeSquares
        .filter(square => !START_SQUARES.includes(square))
        .map(square => TRACK[square] as Cell),
    [game.config.safeSquares],
  );
  const touch = Math.max(sizes.minTouch, cell);

  return (
    <View style={{ width: size, height: size }}>
      <Canvas style={{ width: size, height: size }}>
        <Rect x={0} y={0} width={size} height={size} color={colors.boardCell} />
        {YARD_ORIGINS.map((origin, seat) => (
          <Group key={`yard-${seat}`}>
            <Rect
              x={origin.x * cell}
              y={origin.y * cell}
              width={6 * cell}
              height={6 * cell}
              color={seatColor(seat)}
            />
            <RoundedRect
              x={(origin.x + 1) * cell}
              y={(origin.y + 1) * cell}
              width={4 * cell}
              height={4 * cell}
              r={cell * 0.4}
              color={colors.surface}
            />
          </Group>
        ))}
        {TRACK.map((c, global) => {
          const startSeat = START_SQUARES.indexOf(global);
          return (
            <Group key={`track-${global}`}>
              <Rect
                x={c.x * cell}
                y={c.y * cell}
                width={cell}
                height={cell}
                color={startSeat >= 0 ? seatColor(startSeat) : colors.boardCell}
              />
              <Rect
                x={c.x * cell}
                y={c.y * cell}
                width={cell}
                height={cell}
                color={colors.border}
                style="stroke"
                strokeWidth={1}
              />
            </Group>
          );
        })}
        {[0, 1, 2, 3].flatMap(seat =>
          homeColumn(seat).map((c, i) => (
            <Rect
              key={`home-${seat}-${i}`}
              x={c.x * cell}
              y={c.y * cell}
              width={cell}
              height={cell}
              color={seatColor(seat)}
            />
          )),
        )}
        {stars.map(c => (
          <Path
            key={`star-${c.x}-${c.y}`}
            path={starPath((c.x + 0.5) * cell, (c.y + 0.5) * cell, cell * 0.4)}
            color={colors.inkMuted}
          />
        ))}
        <Path
          path={triangle(
            [
              [6, 6],
              [6, 9],
              [7.5, 7.5],
            ],
            cell,
          )}
          color={seatColor(0)}
        />
        <Path
          path={triangle(
            [
              [6, 6],
              [9, 6],
              [7.5, 7.5],
            ],
            cell,
          )}
          color={seatColor(1)}
        />
        <Path
          path={triangle(
            [
              [9, 6],
              [9, 9],
              [7.5, 7.5],
            ],
            cell,
          )}
          color={seatColor(2)}
        />
        <Path
          path={triangle(
            [
              [6, 9],
              [9, 9],
              [7.5, 7.5],
            ],
            cell,
          )}
          color={seatColor(3)}
        />
        {tokens.map(t => {
          const movable = t.player === game.current && movableTokens.includes(t.token);
          return (
            <Group key={`token-${t.player}-${t.token}`}>
              {movable && <Circle cx={t.cx} cy={t.cy} r={t.r * 1.45} color={colors.highlight} />}
              <Circle cx={t.cx} cy={t.cy} r={t.r} color={colors.border} />
              <Circle cx={t.cx} cy={t.cy} r={t.r * 0.8} color={t.color} />
              <Circle cx={t.cx} cy={t.cy} r={t.r * 0.3} color={colors.surface} />
            </Group>
          );
        })}
      </Canvas>
      {tokens
        .filter(t => t.player === game.current && movableTokens.includes(t.token))
        .map(t => (
          <Pressable
            key={`press-${t.token}`}
            accessibilityRole="button"
            accessibilityLabel={tokenLabel(t.player, t.token)}
            onPress={() => onTokenPress(t.token)}
            testID={`token-${t.token}`}
            style={[
              styles.touch,
              { left: t.cx - touch / 2, top: t.cy - touch / 2, width: touch, height: touch },
            ]}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  touch: { position: 'absolute', borderRadius: 999 },
});
