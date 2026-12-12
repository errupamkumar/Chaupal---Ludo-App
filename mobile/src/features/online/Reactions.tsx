import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';
import { IconButton } from '../../core/design/IconButton';
import { colors, fonts, radii, sizes, spacing, typography } from '../../core/design/tokens';
import type { Reaction } from './onlineSlice';
import { useMotion } from '../../core/design/motion';

/** The fixed reactions (server: MatchService.EMOTES). No free text with strangers (BRD scope). */
export const EMOTES: readonly { id: string; icon: string }[] = [
  { id: 'namaste', icon: '🙏' },
  { id: 'laugh', icon: '😂' },
  { id: 'wow', icon: '😮' },
  { id: 'clap', icon: '👏' },
  { id: 'fire', icon: '🔥' },
  { id: 'heart', icon: '❤️' },
  { id: 'thumbs', icon: '👍' },
  { id: 'angry', icon: '😠' },
  { id: 'cry', icon: '😢' },
  { id: 'oops', icon: '🙈' },
];

export const PHRASES: readonly { id: string; icon: string }[] = [
  { id: 'wellPlayed', icon: '🏆' },
  { id: 'goodLuck', icon: '🍀' },
  { id: 'hurry', icon: '⏰' },
  { id: 'thanks', icon: '🌸' },
];

export function iconOf(emote: string): string {
  return [...EMOTES, ...PHRASES].find(e => e.id === emote)?.icon ?? '💬';
}

/** The 😊 button and its picker (FR-12 quick chat). */
export function ReactionButton({ onSend }: { onSend: (emote: string) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const send = (emote: string) => {
    setOpen(false);
    onSend(emote);
  };
  return (
    <>
      <IconButton
        icon="😊"
        label={t('online2.react')}
        onPress={() => setOpen(true)}
        testID="open-reactions"
      />
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={styles.backdrop}
          onPress={() => setOpen(false)}
          accessibilityRole="button"
        >
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <Text style={styles.sheetTitle} accessibilityRole="header">
              {t('reactions.title')}
            </Text>
            <View style={styles.grid}>
              {EMOTES.map(emote => (
                <Pressable
                  key={emote.id}
                  accessibilityRole="button"
                  accessibilityLabel={t(`reactions.${emote.id}`)}
                  onPress={() => send(emote.id)}
                  style={({ pressed }) => [styles.emoji, pressed && styles.pressed]}
                  testID={`reaction-${emote.id}`}
                >
                  <Text style={styles.emojiText}>{emote.icon}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.phrases}>
              {PHRASES.map(phrase => (
                <Pressable
                  key={phrase.id}
                  accessibilityRole="button"
                  onPress={() => send(phrase.id)}
                  style={({ pressed }) => [styles.phrase, pressed && styles.pressed]}
                  testID={`reaction-${phrase.id}`}
                >
                  <Text style={styles.phraseText} numberOfLines={1}>
                    {phrase.icon} {t(`reactions.${phrase.id}`)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export type Anchor = { top?: number; bottom?: number; left?: number; right?: number };

/**
 * Speech bubbles for recent reactions, each near the corner of the player who sent it, fading out
 * after a few seconds.
 */
export function ReactionBubbles({
  reactions,
  anchorOf,
  nameOf,
}: {
  reactions: readonly Reaction[];
  anchorOf: (seat: number) => Anchor;
  nameOf: (seat: number) => string;
}) {
  const { t } = useTranslation();
  const motion = useMotion();
  const [visible, setVisible] = useState<readonly Reaction[]>([]);
  const newest = reactions[reactions.length - 1];

  useEffect(() => {
    if (!newest) {
      return undefined;
    }
    setVisible(current => [...current.filter(r => r.seat !== newest.seat), newest]);
    const timer = setTimeout(
      () => setVisible(current => current.filter(r => r.id !== newest.id)),
      2600,
    );
    return () => clearTimeout(timer);
  }, [newest]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {visible.map(reaction => {
        const phrase = PHRASES.some(p => p.id === reaction.emote);
        return (
          <Animated.View
            key={reaction.id}
            entering={motion(ZoomIn.springify().damping(10))}
            exiting={motion(FadeOut)}
            style={[styles.bubble, anchorOf(reaction.seat)]}
            accessibilityLiveRegion="polite"
            accessibilityLabel={`${nameOf(reaction.seat)}: ${t(`reactions.${reaction.emote}`)}`}
          >
            <Text style={phrase ? styles.bubblePhrase : styles.bubbleEmoji}>
              {iconOf(reaction.emote)}
              {phrase ? ` ${t(`reactions.${reaction.emote}`)}` : ''}
            </Text>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Bubble positions over a square board for the four screen corners (0 TL, 1 TR, 2 BR, 3 BL). */
export function cornerAnchor(corner: number): Anchor {
  const inset = 12;
  return [
    { top: inset, left: inset },
    { top: inset, right: inset },
    { bottom: inset, right: inset },
    { bottom: inset, left: inset },
  ][corner] as Anchor;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  sheet: {
    gap: spacing.m,
    padding: spacing.m,
    paddingBottom: spacing.xl,
    borderTopLeftRadius: radii.l,
    borderTopRightRadius: radii.l,
    backgroundColor: colors.surface,
  },
  sheetTitle: { ...typography.heading, color: colors.ink, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.s },
  emoji: {
    width: sizes.minTouch + 12,
    height: sizes.minTouch + 12,
    borderRadius: radii.round,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiText: { fontSize: 30, lineHeight: 40 },
  phrases: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s, justifyContent: 'center' },
  phrase: {
    minHeight: sizes.minTouch,
    paddingHorizontal: spacing.m,
    justifyContent: 'center',
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.backgroundDeep,
    backgroundColor: colors.background,
  },
  phraseText: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  pressed: { opacity: 0.7, transform: [{ scale: 0.95 }] },
  bubble: {
    position: 'absolute',
    paddingHorizontal: spacing.s,
    paddingVertical: 4,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    elevation: 8,
  },
  bubbleEmoji: { fontSize: 36, lineHeight: 46 },
  bubblePhrase: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.ink },
});
