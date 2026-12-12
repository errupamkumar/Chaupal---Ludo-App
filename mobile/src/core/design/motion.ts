import { useCallback } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * Entrance and exit animations for a screen, or none when the phone asks for less motion
 * (Settings → Accessibility → Remove animations, or developer animation scale 0).
 *
 * Without this, Reanimated skips the animation under reduced motion but leaves the view at its
 * starting point, i.e. invisible: Home showed no game tiles at all on such a phone (found by the
 * on-device test, 2026-12-12). Usage: `const motion = useMotion();` then
 * `entering={motion(FadeInDown.delay(100))}`.
 */
export function useMotion(): <T>(animation: T) => T | undefined {
  const reduced = useReducedMotion();
  return useCallback(<T>(animation: T) => (reduced ? undefined : animation), [reduced]);
}
