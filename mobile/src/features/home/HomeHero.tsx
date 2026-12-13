import React, { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { ChaupalEmblem } from '../../core/design/ChaupalEmblem';
import { DieFace } from '../../core/design/DieFace';
import { Toran } from '../../core/design/Toran';
import { colors, sizes } from '../../core/design/tokens';
import { HeroSky } from './DuskSky';
import { BAR_HEIGHT, heroLayout } from './heroLayout';
import { SKY } from './sky';

/** The hero's dice bobs gently on the board: a slow 3 s sway, off under reduced motion. */
function HeroDie({ left, bottom, size }: { left: number; bottom: number; size: number }) {
  const reduced = useReducedMotion();
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduced) {
      return undefined;
    }
    bob.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => cancelAnimation(bob);
  }, [reduced, bob]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -6 * bob.value }, { rotate: `${-14 + 6 * bob.value}deg` }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.die, { left, bottom }, style]}>
      <DieFace value={6} size={size} />
    </Animated.View>
  );
}

/**
 * The top of Home (redesign round 2), in layers that never overlap the controls: the evening sky
 * with a tilted board and standing pawns (one Skia canvas), the toran, the top bar (`bar`), the
 * Chaupal emblem and a bobbing dice. About 40% of the screen; everything below it stays calm.
 */
export function HomeHero({
  width,
  height,
  bar,
  emblemSub,
  emblemLabel,
}: {
  width: number;
  height: number;
  /** The profile pill and the settings button. */
  bar: ReactNode;
  /** Words on the emblem's ribbon ("Chaupal · Ludo"). */
  emblemSub: string;
  emblemLabel: string;
}) {
  const layout = heroLayout(width, height);
  return (
    <View style={[styles.hero, { height }]}>
      {width > 0 ? <HeroSky width={width} height={height} /> : null}
      <Toran height={36} />
      <View style={[styles.emblem, { top: layout.emblem.top }]} pointerEvents="none">
        <ChaupalEmblem width={layout.emblem.width} sub={emblemSub} label={emblemLabel} />
      </View>
      <HeroDie {...layout.die} />
      <View style={[styles.bar, { top: layout.barTop }]}>{bar}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: SKY.top,
    borderBottomWidth: 3,
    borderBottomColor: colors.border,
  },
  emblem: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  die: { position: 'absolute' },
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    minHeight: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: sizes.outline * 4,
  },
});
