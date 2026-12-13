import React, { type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { BigButton, type ButtonVariant } from './BigButton';
import { useMotion } from './motion';
import { colors, fonts, sizes, spacing } from './tokens';

export interface ConfirmDialogProps {
  readonly visible: boolean;
  readonly title: string;
  /** The full explanation, for screen readers (and shown when there is no `note`). */
  readonly message: string;
  /** A short picture-first line shown instead of the message, e.g. "📌 Saved on Home as ▶ Continue". */
  readonly note?: ReactNode;
  /** The safe choice: first, biggest, and what Back or a tap outside picks. */
  readonly stayLabel: string;
  readonly stayIcon: string;
  readonly onStay: () => void;
  readonly leaveLabel: string;
  readonly leaveIcon: string;
  readonly leaveVariant?: ButtonVariant;
  readonly onLeave: () => void;
  readonly testID?: string;
}

/** Narrower than this (dp), the two buttons stack instead of sitting side by side. */
const ROW_MIN_WIDTH = 380;

/**
 * A two-choice question as a full-width maroon banner with marigold edges across the dimmed screen
 * (redesign step 7). The safe choice comes first and biggest, and Back or a tap outside the banner
 * means "stay", so a mis-tap never loses anything. No live blur: the screen behind is only dimmed.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  note,
  stayLabel,
  stayIcon,
  onStay,
  leaveLabel,
  leaveIcon,
  leaveVariant = 'plain',
  onLeave,
  testID,
}: ConfirmDialogProps) {
  const motion = useMotion();
  const { width } = useWindowDimensions();
  const row = width >= ROW_MIN_WIDTH;
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onStay}
      statusBarTranslucent
    >
      {/* A tap outside the banner means "stay". Not a separate accessible element: screen-reader
          users have the two buttons, and Back also means "stay". */}
      <Pressable style={styles.backdrop} onPress={onStay} accessible={false}>
        {/* Rises rather than zooms: scaling Devanagari text mid-animation garbles it on some phones. */}
        <Animated.View entering={motion(FadeInUp.duration(240))}>
          {/* Catches taps on the banner so they don't reach the backdrop. Not accessible itself, or
              TalkBack would read the banner as one element and skip the buttons inside. */}
          <Pressable
            style={styles.banner}
            onPress={() => undefined}
            accessible={false}
            testID={testID}
          >
            <View style={styles.inner}>
              <Text style={styles.title} accessibilityRole="header">
                {title}
              </Text>
              {note ? (
                <View accessible accessibilityLabel={message} style={styles.note}>
                  {note}
                </View>
              ) : (
                <Text style={styles.message}>{message}</Text>
              )}
              <View style={row ? styles.buttonsRow : styles.buttonsColumn}>
                <BigButton
                  icon={stayIcon}
                  label={stayLabel}
                  variant="leaf"
                  chevron={false}
                  onPress={onStay}
                  style={row ? styles.stay : undefined}
                  testID={testID ? `${testID}-stay` : undefined}
                />
                <BigButton
                  icon={leaveIcon}
                  label={leaveLabel}
                  variant={leaveVariant}
                  chevron={false}
                  onPress={onLeave}
                  style={row ? styles.leave : undefined}
                  testID={testID ? `${testID}-leave` : undefined}
                />
              </View>
            </View>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(10,8,30,0.62)',
  },
  // Square ends with top and bottom edges only (rounded partial borders draw badly on Android 8).
  banner: {
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderColor: colors.marigold,
    backgroundColor: colors.primary,
    backgroundImage: `linear-gradient(180deg, ${colors.primaryDark}, ${colors.primary} 55%, ${colors.primaryDark})`,
  },
  inner: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: spacing.m,
    paddingHorizontal: spacing.m,
    paddingVertical: spacing.l,
  },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 28,
    lineHeight: 40,
    color: colors.background,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 2,
  },
  note: { alignItems: 'center' },
  message: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 22,
    color: colors.background,
    textAlign: 'center',
  },
  buttonsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s + 2 },
  buttonsColumn: { gap: spacing.s + 2 },
  stay: { flex: 1.35, minHeight: sizes.buttonHeight },
  leave: { flex: 1, minHeight: sizes.buttonHeight },
});
