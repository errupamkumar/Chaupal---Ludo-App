import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { confettiPieces, type ConfettiPiece } from './confettiLayout';

/**
 * A one-off confetti shower over the whole screen for a win. It runs once (no endless animation,
 * which would drain the battery of low-end phones) and is skipped when the system asks for reduced
 * motion. It never takes touches.
 */
export function Confetti({ count = 36 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const pieces = useMemo(() => confettiPieces(count, width), [count, width]);
  if (reduced) {
    return null;
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      {pieces.map(piece => (
        <Piece key={`${piece.x}-${piece.delay}`} piece={piece} fall={height + 60} />
      ))}
    </View>
  );
}

function Piece({ piece, fall }: { piece: ConfettiPiece; fall: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      piece.delay,
      withTiming(1, { duration: piece.duration, easing: Easing.in(Easing.quad) }),
    );
  }, [piece.delay, piece.duration, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value === 0 ? 0 : 1 - Math.max(0, progress.value - 0.8) * 5,
    transform: [
      { translateX: piece.x + Math.sin(progress.value * Math.PI * 3) * piece.drift },
      { translateY: -30 + progress.value * fall },
      { rotate: `${progress.value * piece.spin}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.piece,
        { width: piece.width, height: piece.height, backgroundColor: piece.color },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0, left: 0, borderRadius: 2 },
});
