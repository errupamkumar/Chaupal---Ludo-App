import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { colors, radii } from '../../core/design/tokens';

const CELL = 30;
const GAP = 6;

/**
 * Setup progress drawn as a short stretch of Ludo track: one square per question, and a pawn that
 * hops forward with each answer (and back with Back).
 */
export function StepTrack({ step, total, label }: { step: number; total: number; label: string }) {
  const x = useSharedValue(step * (CELL + GAP));
  useEffect(() => {
    x.value = withSpring(step * (CELL + GAP), { damping: 13, stiffness: 160 });
  }, [step, x]);
  const pawn = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      style={[styles.track, { width: total * CELL + (total - 1) * GAP }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 1, max: total, now: step + 1 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.cell,
            i < step && styles.done,
            i === total - 1 && styles.goal,
            { left: i * (CELL + GAP) },
          ]}
        />
      ))}
      <Animated.View style={[styles.pawn, pawn]}>
        <View style={styles.shine} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: CELL, alignSelf: 'center' },
  cell: {
    position: 'absolute',
    top: 0,
    width: CELL,
    height: CELL,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: 'rgba(43,29,20,0.35)',
    backgroundColor: colors.surface,
  },
  done: { backgroundColor: colors.marigold, borderColor: colors.marigoldDark },
  goal: { backgroundColor: colors.backgroundDeep },
  pawn: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: CELL - 8,
    height: CELL - 8,
    borderRadius: radii.round,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.primaryDark,
    elevation: 4,
  },
  shine: {
    position: 'absolute',
    top: 3,
    left: 4,
    width: 7,
    height: 7,
    borderRadius: radii.round,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
});
