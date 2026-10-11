import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, radii, sizes } from '../../../core/design/tokens';

/** Pip positions on a 3×3 grid for each face. */
const PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Faces flashed while the dice tumbles (cosmetic; the real value comes from the engine). */
const TUMBLE = [3, 5, 2, 6, 1, 4];
const FRAME_MS = 55;

export interface DiceProps {
  readonly value: number | null;
  /** Changes identity on every new roll, which starts the tumble animation. */
  readonly rollKey: unknown;
  readonly enabled: boolean;
  readonly color: string;
  readonly label: string;
  readonly onRoll: () => void;
}

/** The big dice button, bottom-centre for one-handed play (BRD UX). It tumbles on each roll. */
export function Dice({ value, rollKey, enabled, color, label, onRoll }: DiceProps) {
  const [face, setFace] = useState<number | null>(value);
  const spin = useSharedValue(0);
  const bounce = useSharedValue(1);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (value === null || rollKey === null || rollKey === undefined) {
      setFace(value);
      return undefined;
    }
    let frame = 0;
    const timer = setInterval(() => {
      frame += 1;
      if (frame >= TUMBLE.length) {
        clearInterval(timer);
        setFace(value);
      } else {
        setFace(TUMBLE[frame] ?? value);
      }
    }, FRAME_MS);
    spin.value = 0;
    spin.value = withTiming(1, {
      duration: FRAME_MS * TUMBLE.length,
      easing: Easing.out(Easing.quad),
    });
    bounce.value = withSequence(
      withTiming(1.18, { duration: 150 }),
      withTiming(1, { duration: 200 }),
    );
    return () => clearInterval(timer);
    // Only a new roll restarts the animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollKey]);

  useEffect(() => {
    glow.value = enabled ? withRepeat(withTiming(1, { duration: 700 }), -1, true) : withTiming(0);
  }, [enabled, glow]);

  const tumbleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }, { scale: bounce.value }],
  }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: glow.value * 0.7,
    transform: [{ scale: 1 + glow.value * 0.12 }],
  }));

  const pips = face ? PIPS[face] ?? [] : [];
  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.halo, { backgroundColor: colors.highlight }, haloStyle]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !enabled }}
        disabled={!enabled}
        onPress={onRoll}
        testID="dice"
      >
        <Animated.View style={[styles.dice, { borderColor: color }, tumbleStyle]}>
          {face ? (
            <View style={styles.grid}>
              {Array.from({ length: 9 }, (_, i) => (
                <View key={i} style={styles.slot}>
                  {pips.includes(i) && <View style={styles.pip} />}
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.blank}>
              <Text style={styles.blankIcon}>🎲</Text>
            </View>
          )}
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: sizes.dice + 28,
    height: sizes.dice + 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: sizes.dice + 24,
    height: sizes.dice + 24,
    borderRadius: radii.l + 6,
  },
  dice: {
    width: sizes.dice,
    height: sizes.dice,
    borderRadius: radii.l,
    borderWidth: 6,
    backgroundColor: colors.surface,
    padding: 10,
    elevation: 8,
  },
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  slot: { width: '33.33%', height: '33.33%', alignItems: 'center', justifyContent: 'center' },
  pip: { width: 15, height: 15, borderRadius: 8, backgroundColor: colors.ink },
  blank: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  blankIcon: { fontSize: 40, lineHeight: 52 },
});
