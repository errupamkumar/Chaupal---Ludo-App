import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, radii } from './tokens';

const TRACK_W = 60;
const TRACK_H = 34;
const KNOB = 26;
const TRAVEL = TRACK_W - KNOB - 8;

/**
 * An on/off switch drawn in the app's own look (Settings, redesign step 13): leaf green with a ✓
 * when on, muted brown with a ✕ when off, so the state reads without colour too. It is only the
 * picture: the whole settings row around it is the tappable switch for touch and TalkBack.
 * `onValueChange` is not called from here; it stays a prop so a test can flip the switch by its
 * testID, as with React Native's Switch.
 */
export function Toggle({
  value,
  testID,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
}) {
  const reduced = useReducedMotion();
  const at = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    at.value = reduced ? (value ? 1 : 0) : withTiming(value ? 1 : 0, { duration: 120 });
  }, [value, reduced, at]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * TRAVEL }] }));

  return (
    <View
      style={[styles.track, { backgroundColor: value ? colors.leaf : colors.inkMuted }]}
      testID={testID}
    >
      <Animated.View style={[styles.knob, knob]}>
        <Text style={[styles.mark, { color: value ? colors.leaf : colors.inkMuted }]}>
          {value ? '✓' : '✕'}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    padding: 2,
    justifyContent: 'center',
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 18 },
});
