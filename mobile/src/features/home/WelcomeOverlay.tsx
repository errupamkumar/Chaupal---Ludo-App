import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { colors, fonts, spacing } from '../../core/design/tokens';
import { useSpokenLine } from '../../core/voice/useVoice';
import { WelcomeSky } from './DuskSky';
import { SKY } from './sky';
import { WELCOME_MS } from './welcome';
import { useMotion } from '../../core/design/motion';

/**
 * The greeting when the app opens: "🙏 Namaste, Ramesh! Welcome back to Chaupal. Shall we play?"
 * on the evening sky, as if arriving at the village square. It leaves by itself after a few
 * seconds, or at a tap anywhere.
 */
export function WelcomeOverlay({
  hello,
  line,
  invite,
  skipLabel,
  onDone,
}: {
  hello: string;
  line: string;
  invite: string;
  skipLabel: string;
  onDone: () => void;
}) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const motion = useMotion();
  useEffect(() => {
    const timer = setTimeout(onDone, WELCOME_MS);
    return () => clearTimeout(timer);
  }, [onDone]);
  // Said once, in a warm voice, as the words appear.
  useSpokenLine({ text: `${hello} ${line}. ${invite}`, delayMs: 300 }, 'welcome');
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
      <Pressable
        style={styles.fill}
        onLayout={onLayout}
        onPress={onDone}
        accessibilityRole="button"
        accessibilityLabel={`${hello} ${line}. ${invite} ${skipLabel}`}
        testID="welcome"
      >
        {width > 0 ? <WelcomeSky width={width} height={height} /> : null}
        <View style={styles.center}>
          <Animated.View entering={motion(FadeInDown.delay(120).springify().damping(13))}>
            <Text style={styles.namaste}>🙏</Text>
          </Animated.View>
          <Animated.View entering={motion(FadeInDown.delay(320).duration(420))}>
            <Text style={styles.hello} numberOfLines={2} adjustsFontSizeToFit>
              {hello}
            </Text>
          </Animated.View>
          <Animated.View entering={motion(FadeInDown.delay(520).duration(420))}>
            <Text style={styles.line}>{line}</Text>
          </Animated.View>
          <Animated.View
            entering={motion(FadeInDown.delay(820).duration(420))}
            style={styles.inviteWrap}
          >
            <Text style={styles.invite}>{invite}</Text>
          </Animated.View>
        </View>
        <Animated.View entering={motion(FadeIn.delay(1400).duration(500))}>
          <Text style={styles.skip}>{skipLabel}</Text>
        </Animated.View>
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
  inviteWrap: {
    marginTop: spacing.l,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.s,
    borderRadius: 999,
    backgroundColor: colors.marigold,
  },
  invite: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 28, color: colors.ink },
  skip: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,244,222,0.7)',
    textAlign: 'center',
  },
});
