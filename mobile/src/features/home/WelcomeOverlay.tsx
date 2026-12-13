import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { BigButton } from '../../core/design/BigButton';
import { useMotion } from '../../core/design/motion';
import { colors, fonts, radii, spacing } from '../../core/design/tokens';
import { WelcomeSky } from './DuskSky';
import { SKY } from './sky';

/** The one real button on the welcome: the same wide action Home offers (continue / play again). */
export interface WelcomeAction {
  readonly icon: string;
  readonly label: string;
  readonly a11yLabel: string;
  readonly extraIcon?: string;
  readonly onPress: () => void;
}

/** The thin marigold bar that shrinks while the welcome waits to close by itself. */
function TimeLeft({ durationMs }: { durationMs: number }) {
  const left = useSharedValue(1);
  useEffect(() => {
    left.value = withTiming(0, { duration: durationMs, easing: Easing.linear });
  }, [durationMs, left]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: left.value }] }));
  return (
    <View style={styles.track} importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.bar, fill]} />
    </View>
  );
}

/**
 * The greeting when the app opens (redesign step 10): "🙏 Namaste, Ramesh! Welcome back to
 * Chaupal" on the evening sky, as if arriving at the village square, with one real button for
 * what Home would offer first (▶ Continue a saved game, 🔁 Play again). It closes by itself after
 * `durationMs` (a thin bar shows the time left), or at a tap anywhere, which goes to Home.
 */
export function WelcomeOverlay({
  hello,
  line,
  skipLabel,
  action,
  durationMs,
  onDone,
}: {
  hello: string;
  line: string;
  /** "Tap to continue": the screen reader's way to close it. */
  skipLabel: string;
  action?: WelcomeAction;
  durationMs: number;
  onDone: () => void;
}) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const motion = useMotion();
  const reduced = useReducedMotion();
  useEffect(() => {
    const timer = setTimeout(onDone, durationMs);
    return () => clearTimeout(timer);
  }, [onDone, durationMs]);
  const { width, height } = box;
  const onLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setBox({ width: w, height: h });
  };

  return (
    <Animated.View
      entering={motion(FadeIn.duration(200))}
      exiting={motion(FadeOut.duration(450))}
      style={StyleSheet.absoluteFill}
    >
      {/* A tap anywhere goes Home. Not an accessible element itself, so TalkBack reaches the
          greeting, the button and "Tap to continue" one by one. */}
      <Pressable
        style={styles.fill}
        onLayout={onLayout}
        onPress={onDone}
        accessible={false}
        testID="welcome"
      >
        {width > 0 ? <WelcomeSky width={width} height={height} /> : null}
        <View style={styles.center}>
          <Animated.View entering={motion(FadeInDown.delay(120).springify().damping(13))}>
            <Text style={styles.namaste} importantForAccessibility="no">
              🙏
            </Text>
          </Animated.View>
          <Animated.View entering={motion(FadeInDown.delay(320).duration(420))}>
            <Text style={styles.hello} numberOfLines={2} adjustsFontSizeToFit>
              {hello}
            </Text>
          </Animated.View>
          <Animated.View entering={motion(FadeInDown.delay(520).duration(420))}>
            <Text style={styles.line}>{line}</Text>
          </Animated.View>
          {action ? (
            <Animated.View
              entering={motion(FadeInDown.delay(760).duration(420))}
              style={styles.action}
            >
              <BigButton
                icon={action.icon}
                label={action.label}
                a11yLabel={action.a11yLabel}
                extraIcon={action.extraIcon}
                variant="marigold"
                size="l"
                onPress={action.onPress}
                testID="welcome-action"
              />
            </Animated.View>
          ) : null}
        </View>
        <View style={styles.bottom}>
          {reduced ? null : <TimeLeft durationMs={durationMs} />}
          <Text
            style={styles.skip}
            accessibilityRole="button"
            accessibilityLabel={`${hello} ${line}. ${skipLabel}`}
            onPress={onDone}
          >
            {skipLabel}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // A plain evening colour first: the drawn sky can take a moment to appear on slow phones, and
  // the greeting must never sit on top of Home without a backdrop.
  fill: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: spacing.xl * 2,
    backgroundColor: SKY.middle,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.l },
  namaste: { fontSize: 88, lineHeight: 112, textAlign: 'center' },
  hello: {
    fontFamily: fonts.extrabold,
    fontSize: 40,
    lineHeight: 58,
    color: colors.background,
    textAlign: 'center',
  },
  line: {
    fontFamily: fonts.semibold,
    fontSize: 21,
    lineHeight: 32,
    color: 'rgba(255,244,222,0.9)',
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  action: { alignSelf: 'stretch', marginTop: spacing.l },
  bottom: { alignItems: 'center', gap: spacing.s },
  track: {
    width: 160,
    height: 5,
    borderRadius: radii.round,
    backgroundColor: 'rgba(255,244,222,0.25)',
    overflow: 'hidden',
  },
  bar: {
    width: '100%',
    height: '100%',
    borderRadius: radii.round,
    backgroundColor: colors.marigold,
    transformOrigin: 'left',
  },
  skip: {
    minHeight: 48,
    paddingHorizontal: spacing.m,
    textAlignVertical: 'center',
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,244,222,0.7)',
    textAlign: 'center',
  },
});
