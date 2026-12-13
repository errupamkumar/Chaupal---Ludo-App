import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { DieFace } from '../../../core/design/DieFace';
import { colors, sizes } from '../../../core/design/tokens';

/** Faces flashed while the dice tumbles (cosmetic; the real value comes from the engine). */
const TUMBLE = [3, 5, 2, 6, 1, 4, 3, 5];
const FRAME_MS = 55;

export interface DiceProps {
  /** The face to show; null before anyone has rolled (a blank face). */
  readonly value: number | null;
  /** Changes identity on every new roll, which starts the tumble animation. */
  readonly rollKey: unknown;
  readonly enabled: boolean;
  readonly label: string;
  readonly onRoll: () => void;
  /** Who made the roll in `value`: the table shows it in that player's dock. */
  readonly rolledBy?: number | null;
}

/**
 * A white dice in the redesign's look. A new roll makes it pop and tumble through a few faces
 * (skipped under reduced motion); while it may be rolled it glows yellow. `interactive={false}`
 * draws it as a picture only (the other players' docks).
 */
export function Dice({
  value,
  rollKey,
  enabled,
  label,
  onRoll,
  size = sizes.dice,
  interactive = true,
  testID = 'dice',
}: DiceProps & { size?: number; interactive?: boolean; testID?: string }) {
  const reduced = useReducedMotion();
  const [face, setFace] = useState<number | null>(value);
  const seenKey = useRef(rollKey);
  const pop = useSharedValue(1);
  const tilt = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    const fresh = rollKey !== seenKey.current;
    seenKey.current = rollKey;
    if (!fresh || value === null || reduced) {
      setFace(value);
      return undefined;
    }
    let frame = 0;
    setFace(TUMBLE[0] ?? value);
    const timer = setInterval(() => {
      frame += 1;
      if (frame >= TUMBLE.length) {
        clearInterval(timer);
        setFace(value);
      } else {
        setFace(TUMBLE[frame] ?? value);
      }
    }, FRAME_MS);
    pop.value = withSequence(
      withTiming(1.3, { duration: 100 }),
      withTiming(1.3, { duration: 200 }),
      withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }),
    );
    tilt.value = withSequence(
      withTiming(-25, { duration: 150 }),
      withTiming(20, { duration: 150 }),
      withTiming(0, { duration: 200, easing: Easing.out(Easing.quad) }),
    );
    return () => clearInterval(timer);
  }, [rollKey, value, reduced, pop, tilt]);

  useEffect(() => {
    if (!enabled) {
      cancelAnimation(glow);
      glow.value = withTiming(0, { duration: 150 });
      return undefined;
    }
    if (reduced) {
      glow.value = 0.8;
      return undefined;
    }
    glow.value = withRepeat(
      withTiming(1, { duration: 600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => cancelAnimation(glow);
  }, [enabled, reduced, glow]);

  const tumbleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }, { rotate: `${tilt.value}deg` }],
  }));
  const haloStyle = useAnimatedStyle(() => ({ opacity: glow.value * 0.85 }));

  const radius = Math.round(size * 0.23);
  const ring = Math.max(5, Math.round(size * 0.09));
  const depth = Math.max(3, Math.round(size * 0.075));
  const picture = (
    <View style={{ width: size, height: size + depth }}>
      <Animated.View
        style={[
          styles.halo,
          {
            left: -ring,
            top: -ring,
            width: size + 2 * ring,
            height: size + depth + 2 * ring,
            borderRadius: radius + ring,
          },
          haloStyle,
        ]}
      />
      <Animated.View style={tumbleStyle}>
        <DieFace value={face ?? 0} size={size} />
      </Animated.View>
    </View>
  );

  if (!interactive) {
    return (
      <View accessible={false} importantForAccessibility="no-hide-descendants">
        {picture}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onRoll}
      hitSlop={Math.max(0, Math.ceil((sizes.minTouch - size) / 2))}
      testID={testID}
    >
      {picture}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  halo: { position: 'absolute', backgroundColor: colors.highlight },
});
