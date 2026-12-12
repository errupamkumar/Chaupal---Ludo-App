import React from 'react';
import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { BigButton, type ButtonVariant } from './BigButton';
import { colors, radii, spacing, typography } from './tokens';
import { useMotion } from './motion';

export interface ConfirmDialogProps {
  readonly visible: boolean;
  /** Large emoji above the title. */
  readonly icon: string;
  readonly title: string;
  readonly message: string;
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

/**
 * A two-choice question in a card over the screen. The safe choice comes first, and Back or a tap
 * outside the card means "stay", so a mis-tap never loses anything.
 */
export function ConfirmDialog({
  visible,
  icon,
  title,
  message,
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
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onStay}
      statusBarTranslucent
    >
      {/* A tap outside the card means "stay". Not a separate accessible element: screen-reader
          users have the two buttons, and Back also means "stay". */}
      <Pressable style={styles.backdrop} onPress={onStay} accessible={false}>
        {/* Rises rather than zooms: scaling Devanagari text mid-animation garbles it on some phones. */}
        <Animated.View entering={motion(FadeInUp.duration(240))} style={styles.cardWrap}>
          {/* Catches taps on the card so they don't reach the backdrop. Not accessible itself, or
              TalkBack would read the card as one element and skip the buttons inside. */}
          <Pressable
            style={styles.card}
            onPress={() => undefined}
            accessible={false}
            testID={testID}
          >
            <Text style={styles.icon}>{icon}</Text>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <Text style={styles.message}>{message}</Text>
            <BigButton
              icon={stayIcon}
              label={stayLabel}
              variant="leaf"
              onPress={onStay}
              testID={testID ? `${testID}-stay` : undefined}
            />
            <BigButton
              icon={leaveIcon}
              label={leaveLabel}
              variant={leaveVariant}
              onPress={onLeave}
              testID={testID ? `${testID}-leave` : undefined}
            />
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
    alignItems: 'center',
    padding: spacing.l,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  cardWrap: { width: '100%', maxWidth: 420 },
  card: {
    gap: spacing.m,
    padding: spacing.l,
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  icon: { fontSize: 52, lineHeight: 68, textAlign: 'center' },
  title: {
    ...typography.heading,
    fontSize: 24,
    lineHeight: 34,
    color: colors.primary,
    textAlign: 'center',
  },
  message: { ...typography.body, color: colors.ink, textAlign: 'center' },
});
