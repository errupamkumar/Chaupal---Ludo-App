import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  RoundedRect,
  vec,
} from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  DOME_PATH,
  EMBLEM_HEIGHT,
  EMBLEM_WIDTH,
  FINIAL_PATH,
  GEMS,
  RAYS_TOP,
  RIBBON_PATH,
  RIBBON_TAILS_PATH,
  RIBBON_TEXT,
  RIBS_PATH,
  sunRays,
  UNDERSIDE_PATH,
  WORDMARK_BOTTOM,
  WORDMARK_PATH,
  WORDMARK_TOP,
} from './emblemArt';
import { colors, fonts } from './tokens';

const INK = colors.ink;
const DOME = ['#B87500', '#FFE38A', '#F4A300', '#9A5F00'];
const DOME_STOPS = [0, 0.35, 0.6, 1];
const RED = ['#C8322A', colors.primaryDark];
const GOLD = ['#FFF6D2', '#FFD04A', '#E58A00'];

export interface ChaupalEmblemProps {
  /** Drawn width in dp; the height follows the emblem's 300 × 186 shape. */
  readonly width: number;
  /** Sun rays behind the dome (Language screen); off on Home. */
  readonly rays?: boolean;
  /** Words on the ribbon, from the locale files ("Chaupal · Ludo", "लूडो · साँप-सीढ़ी"). */
  readonly sub: string;
  /** Spoken by screen readers (the app's name). */
  readonly label: string;
}

/**
 * The Chaupal emblem, drawn in code from docs/redesign/assets/logo/emblem.js (no PNG): pavilion
 * dome with kalash and seat-colour gems, the gold चौपाल wordmark (outlined once from Poppins, so
 * it needs no font) and a maroon ribbon. The ribbon's words are live text, so they follow the
 * player's language.
 */
export function ChaupalEmblem({ width, rays = false, sub, label }: ChaupalEmblemProps) {
  const scale = width / EMBLEM_WIDTH;
  const top = rays ? RAYS_TOP : 0;
  const height = (EMBLEM_HEIGHT + top) * scale;
  const rayList = useMemo(() => (rays ? sunRays() : []), [rays]);

  return (
    <View style={{ width, height }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group transform={[{ scale }, { translateY: top }]}>
          {rayList.map(ray => (
            <Path
              key={ray.path}
              path={ray.path}
              style="stroke"
              strokeWidth={ray.width}
              strokeCap="round"
              color="#FFD36B"
              opacity={ray.opacity}
            />
          ))}
          <Path path="M150 3v10" style="stroke" strokeWidth={2.5} color={INK} />
          <Circle cx={150} cy={5} r={3.2} color={colors.marigold} />
          <Circle cx={150} cy={5} r={3.2} style="stroke" strokeWidth={2} color={INK} />
          {[FINIAL_PATH, DOME_PATH].map(d => (
            <Group key={d}>
              <Path path={d}>
                <LinearGradient
                  start={vec(116, 0)}
                  end={vec(184, 0)}
                  colors={DOME}
                  positions={DOME_STOPS}
                />
              </Path>
              <Path
                path={d}
                style="stroke"
                strokeWidth={d === DOME_PATH ? 3 : 2.2}
                strokeJoin="round"
                color={INK}
              />
            </Group>
          ))}
          <Path path={RIBS_PATH} style="stroke" strokeWidth={1.6} color="#9A5F00" />
          <RoundedRect x={104} y={58} width={92} height={14} r={5}>
            <LinearGradient start={vec(0, 58)} end={vec(0, 72)} colors={RED} />
          </RoundedRect>
          <RoundedRect
            x={104}
            y={58}
            width={92}
            height={14}
            r={5}
            style="stroke"
            strokeWidth={3}
            color={INK}
          />
          <Path path={UNDERSIDE_PATH} color={colors.primaryDark} />
          <Path
            path={UNDERSIDE_PATH}
            style="stroke"
            strokeWidth={3}
            strokeJoin="round"
            color={INK}
          />
          {GEMS.map(gem => (
            <Group key={gem.x}>
              <Circle cx={gem.x} cy={65} r={3.6} color={gem.color} />
              <Circle
                cx={gem.x}
                cy={65}
                r={3.6}
                style="stroke"
                strokeWidth={1.4}
                color={colors.background}
              />
            </Group>
          ))}
          {/* The wordmark: a dark shadow 5 units down, then a maroon edge under a gold fill. */}
          <Group transform={[{ translateY: 5 }]}>
            <Path
              path={WORDMARK_PATH}
              style="stroke"
              strokeWidth={12}
              strokeJoin="round"
              color={INK}
            />
            <Path path={WORDMARK_PATH} color={INK} />
          </Group>
          <Path
            path={WORDMARK_PATH}
            style="stroke"
            strokeWidth={9}
            strokeJoin="round"
            color={colors.primaryDark}
          />
          <Path path={WORDMARK_PATH}>
            <LinearGradient
              start={vec(0, WORDMARK_TOP)}
              end={vec(0, WORDMARK_BOTTOM)}
              colors={GOLD}
              positions={[0, 0.45, 1]}
            />
          </Path>
          <Path path={RIBBON_TAILS_PATH} color={colors.primaryDark} />
          <Path
            path={RIBBON_TAILS_PATH}
            style="stroke"
            strokeWidth={2.5}
            strokeJoin="round"
            color={INK}
          />
          <Path path={RIBBON_PATH}>
            <LinearGradient start={vec(0, 156)} end={vec(0, 180)} colors={RED} />
          </Path>
          <Path path={RIBBON_PATH} style="stroke" strokeWidth={2.5} color={INK} />
        </Group>
      </Canvas>
      <View
        pointerEvents="none"
        style={[
          styles.ribbon,
          {
            left: RIBBON_TEXT.x * scale,
            top: (RIBBON_TEXT.y + top) * scale,
            width: RIBBON_TEXT.width * scale,
            height: RIBBON_TEXT.height * scale,
          },
        ]}
      >
        <Text
          style={[
            styles.sub,
            { fontSize: RIBBON_TEXT.fontSize * scale, lineHeight: RIBBON_TEXT.height * scale },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          importantForAccessibility="no"
        >
          {sub}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ribbon: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  sub: { fontFamily: fonts.bold, color: colors.background, textAlign: 'center' },
});
