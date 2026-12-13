import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useMotion } from './motion';
import { colors, fonts, radii, sizes, spacing } from './tokens';

/**
 * A short marigold message over the screen ("🌐 Online play comes in a later update", a ladder or
 * a snake). It goes away by itself after `durationMs`, never takes a tap and is announced by
 * screen readers. Render it with `key={message}` so a new message restarts the timer. `delayMs`
 * holds it back, so a ladder's message lands with the token.
 */
export function Toast({
  message,
  onDone,
  durationMs = 1600,
  delayMs = 0,
  top = '58%',
  testID = 'toast',
}: {
  message: string;
  onDone: () => void;
  durationMs?: number;
  delayMs?: number;
  top?: `${number}%` | number;
  testID?: string;
}) {
  const motion = useMotion();
  const [shown, setShown] = useState(delayMs <= 0);
  useEffect(() => {
    const timer = shown ? setTimeout(onDone, durationMs) : setTimeout(() => setShown(true), delayMs);
    return () => clearTimeout(timer);
  }, [shown, onDone, durationMs, delayMs]);
  if (!shown) {
    return null;
  }

  return (
    <View pointerEvents="none" style={[styles.layer, { top }]}>
      <Animated.View
        entering={motion(FadeIn.duration(160))}
        exiting={motion(FadeOut.duration(200))}
        style={styles.toast}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        testID={testID}
      >
        <Text style={styles.text}>{message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 20 },
  toast: {
    maxWidth: '86%',
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.s,
    borderRadius: radii.m,
    borderWidth: sizes.outline,
    borderColor: colors.border,
    backgroundColor: colors.marigold,
    elevation: 6,
  },
  text: {
    fontFamily: fonts.bold,
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
    textAlign: 'center',
  },
});
