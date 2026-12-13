import React, { useEffect, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Goti } from '../../core/design/Goti';
import { colors, fonts, radii } from '../../core/design/tokens';
import type { SeatColor } from '../ludo/board/geometry';

/** Largest text size the docks follow from the phone's font setting (they sit in a fixed row). */
export const DOCK_FONT_LIMIT = 1.3;

export interface DockPlayer {
  readonly name: string;
  /** Emoji face: you, a computer player, a friend. */
  readonly avatar: string;
  readonly color: SeatColor;
  /** The line under the name: "🏠 2/4" in Ludo, "📍 42" in Snakes & Ladders. */
  readonly detail: string;
  /** Small extra line, e.g. the partner in Team Up. */
  readonly tag?: string;
}

/**
 * A player's corner of the table (redesign round 2): their standing goti, face, name and progress,
 * and their own dice. Glass-lite on the evening sky (a see-through fill and a light edge, no blur).
 * The dock whose turn it is turns indigo with a yellow edge and glow, and a yellow pointer beside it
 * nudges towards it. Docks on the right are mirrored, so every dice sits towards the middle.
 */
export function DiceDock({
  player,
  active,
  mirrored,
  dice,
  label,
  hint,
}: {
  player: DockPlayer;
  active: boolean;
  mirrored: boolean;
  dice: ReactNode;
  /** What a screen reader says for the dock (name, progress, whose turn). */
  label: string;
  /** Shown under the dice (the first turns' "Tap here to roll"). */
  hint?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const nudge = useSharedValue(0);
  useEffect(() => {
    if (!active || reduced) {
      cancelAnimation(nudge);
      nudge.value = 0;
      return undefined;
    }
    nudge.value = withRepeat(
      withTiming(1, { duration: 400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => cancelAnimation(nudge);
  }, [active, reduced, nudge]);
  // The pointer moves 5 dp towards the dock and back.
  const pointerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (mirrored ? 5 : -5) * nudge.value }],
  }));

  return (
    <View style={[styles.dock, mirrored && styles.mirrored, active ? styles.active : styles.idle]}>
      {active ? <View pointerEvents="none" style={styles.glow} /> : null}
      <View pointerEvents="none" style={styles.shine} />
      <View accessible accessibilityLabel={label} style={[styles.who, mirrored && styles.whoRight]}>
        <Goti seat={player.color} size={38} />
        <View style={styles.texts}>
          <Text style={styles.avatar} maxFontSizeMultiplier={DOCK_FONT_LIMIT}>
            {player.avatar}
          </Text>
          <Text style={styles.name} numberOfLines={2} maxFontSizeMultiplier={DOCK_FONT_LIMIT}>
            {player.name}
          </Text>
          <Text style={styles.detail} numberOfLines={1} maxFontSizeMultiplier={DOCK_FONT_LIMIT}>
            {player.detail}
          </Text>
          {player.tag ? (
            <Text style={styles.tag} numberOfLines={1} maxFontSizeMultiplier={DOCK_FONT_LIMIT}>
              {player.tag}
            </Text>
          ) : null}
        </View>
      </View>
      <View>
        {dice}
        {hint ? (
          <View pointerEvents="none" style={styles.hintLayer}>
            {hint}
          </View>
        ) : null}
      </View>
      {active ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pointer,
            mirrored ? styles.pointerLeft : styles.pointerRight,
            pointerStyle,
          ]}
        >
          <View style={mirrored ? styles.arrowRight : styles.arrowLeft} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * "👆 Tap here to roll" under the dice for a player's first turns: the hand bobs towards the dice
 * (still under reduced motion). Only the hand moves; the words never scale.
 */
export function RollHint({ label }: { label: string }) {
  const reduced = useReducedMotion();
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduced) {
      bob.value = 0;
      return undefined;
    }
    bob.value = withRepeat(
      withTiming(1, { duration: 500, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => cancelAnimation(bob);
  }, [reduced, bob]);
  const handStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * bob.value }] }));
  return (
    <View style={styles.hint} testID="roll-hint">
      <Animated.Text style={[styles.hand, handStyle]} maxFontSizeMultiplier={DOCK_FONT_LIMIT}>
        👆
      </Animated.Text>
      <Text style={styles.hintText} numberOfLines={2} maxFontSizeMultiplier={DOCK_FONT_LIMIT}>
        {label}
      </Text>
    </View>
  );
}

const ARROW = 11;

const styles = StyleSheet.create({
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 4,
    borderRadius: radii.m,
    // Glass-lite: a dark see-through base with a white gradient over it (no blur).
    backgroundColor: 'rgba(28,36,86,0.55)',
    backgroundImage: `linear-gradient(180deg, ${colors.glass.fillTop}, ${colors.glass.fillBottom})`,
  },
  mirrored: { flexDirection: 'row-reverse' },
  idle: { borderWidth: 1.5, borderColor: colors.glass.edge },
  active: {
    borderWidth: 2.5,
    borderColor: colors.highlight,
    backgroundColor: colors.secondary,
  },
  glow: {
    position: 'absolute',
    left: -6,
    top: -6,
    right: -6,
    bottom: -6,
    borderRadius: radii.m + 6,
    borderWidth: 3.5,
    borderColor: 'rgba(255,225,77,0.45)',
  },
  shine: {
    position: 'absolute',
    left: radii.m,
    right: radii.m,
    top: 0,
    height: 1,
    backgroundColor: colors.glass.shine,
  },
  who: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  whoRight: { flexDirection: 'row-reverse' },
  texts: { alignItems: 'center', maxWidth: 66, flexShrink: 1 },
  avatar: { fontSize: 15, lineHeight: 20 },
  name: {
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 15,
    color: colors.inkOnDark,
    textAlign: 'center',
  },
  detail: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.inkOnDark },
  tag: { fontFamily: fonts.medium, fontSize: 10.5, lineHeight: 14, color: colors.inkOnDark },
  hintLayer: {
    position: 'absolute',
    top: '100%',
    left: -70,
    right: -70,
    alignItems: 'center',
  },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: 2 },
  hand: { fontSize: 24, lineHeight: 32 },
  hintText: {
    maxWidth: 128,
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 16,
    color: colors.highlight,
  },
  pointer: { position: 'absolute', top: '50%', marginTop: -ARROW },
  pointerRight: { right: -(ARROW + 12) },
  pointerLeft: { left: -(ARROW + 12) },
  // Plain border triangles (no radius): Android 8 draws these reliably.
  arrowLeft: {
    width: 0,
    height: 0,
    borderTopWidth: ARROW,
    borderBottomWidth: ARROW,
    borderRightWidth: ARROW + 4,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderRightColor: colors.highlight,
  },
  arrowRight: {
    width: 0,
    height: 0,
    borderTopWidth: ARROW,
    borderBottomWidth: ARROW,
    borderLeftWidth: ARROW + 4,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: colors.highlight,
  },
});
