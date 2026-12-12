import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useTapSound } from '../../core/audio/useAudio';
import { BigButton } from '../../core/design/BigButton';
import { colors, fonts, radii, spacing, typography } from '../../core/design/tokens';
import type { DailyClaim, WalletInfo } from '../online/onlineService';
import { useMotion } from '../../core/design/motion';

/** FR-10: the daily reward, with the 7-day streak and today's coins. */
export function DailyRewardSheet({
  visible,
  wallet,
  onClaim,
  onClose,
}: {
  visible: boolean;
  wallet: WalletInfo | null;
  onClaim: () => Promise<DailyClaim | null>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const motion = useMotion();
  const tap = useTapSound();
  const [claimed, setClaimed] = useState<DailyClaim | null>(null);
  const [busy, setBusy] = useState(false);
  const streakDone = claimed
    ? claimed.streak
    : wallet?.dailyClaimed
    ? wallet.dailyStreak
    : (wallet?.nextStreak ?? 1) - 1;
  const today = claimed?.streak ?? wallet?.nextStreak ?? 1;

  const claim = async () => {
    setBusy(true);
    const result = await onClaim();
    setBusy(false);
    if (result) {
      tap(result.granted ? 'win' : 'tap');
      setClaimed(result);
    }
  };

  const close = () => {
    setClaimed(null);
    onClose();
  };

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityRole="button">
        <Pressable style={styles.card} onPress={() => undefined}>
          <Text style={styles.gift}>🎁</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t('wallet.dailyTitle')}
          </Text>
          <View style={styles.days}>
            {Array.from({ length: 7 }, (_, i) => {
              const day = i + 1;
              const done = day <= streakDone;
              const isToday = !wallet?.dailyClaimed && !claimed && day === today;
              return (
                <View
                  key={day}
                  style={[styles.day, done && styles.dayDone, isToday && styles.dayToday]}
                  accessibilityLabel={t('wallet.dailyDay', { day })}
                >
                  <Text style={styles.dayIcon}>{done ? '✅' : day === 7 ? '🎁' : '💰'}</Text>
                  <Text style={styles.dayText}>{day}</Text>
                </View>
              );
            })}
          </View>
          <Text style={styles.hint}>{t('wallet.dailyStreak')}</Text>
          {wallet === null ? (
            <Text style={styles.hint}>{t('wallet.offline')}</Text>
          ) : claimed?.granted ? (
            <Animated.Text entering={motion(ZoomIn.springify())} style={styles.got}>
              {t('wallet.dailyGot', { coins: claimed.coins })}
            </Animated.Text>
          ) : wallet.dailyClaimed || claimed ? (
            <Text style={styles.done}>{t('wallet.dailyDone')}</Text>
          ) : (
            <BigButton
              icon="💰"
              label={t('wallet.dailyClaim', { coins: wallet.dailyCoins })}
              variant="marigold"
              disabled={busy}
              onPress={claim}
              testID="claim-daily"
            />
          )}
          <BigButton icon="✖️" label={t('common.close')} variant="plain" onPress={close} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.l,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  card: {
    gap: spacing.m,
    padding: spacing.l,
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'stretch',
  },
  gift: { fontSize: 56, lineHeight: 72, textAlign: 'center' },
  title: {
    ...typography.title,
    fontSize: 26,
    lineHeight: 36,
    color: colors.primary,
    textAlign: 'center',
  },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderRadius: radii.s,
    borderWidth: 2,
    borderColor: colors.backgroundDeep,
    backgroundColor: colors.background,
  },
  dayDone: { borderColor: colors.leaf, backgroundColor: '#E6F4E6' },
  dayToday: {
    borderColor: colors.marigold,
    backgroundColor: '#FFF6DC',
    transform: [{ scale: 1.08 }],
  },
  dayIcon: { fontSize: 18, lineHeight: 24 },
  dayText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, color: colors.ink },
  hint: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  got: { ...typography.title, color: colors.leaf, textAlign: 'center' },
  done: { ...typography.body, color: colors.ink, textAlign: 'center' },
});
