import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { RootStackParamList } from '../../app/navigation';
import { BigButton } from '../../core/design/BigButton';
import { Header } from '../../core/design/Header';
import { Screen } from '../../core/design/Screen';
import { colors, fonts, radii, spacing, typography } from '../../core/design/tokens';
import type { BoardRow, WeeklyBoardInfo } from '../online/onlineService';
import { useOnlineService } from '../online/OnlineServiceContext';
import { useMotion } from '../../core/design/motion';

type Props = NativeStackScreenProps<RootStackParamList, 'Leaderboard'>;

const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

/** FR-14: this week's online champions and the player's own place. */
export function LeaderboardScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const service = useOnlineService();
  const [board, setBoard] = useState<WeeklyBoardInfo | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'offline'>('loading');

  const load = useCallback(() => {
    setState('loading');
    service
      .weeklyBoard()
      .then(result => {
        setBoard(result);
        setState('ready');
      })
      .catch(() => setState('offline'));
  }, [service]);

  useEffect(load, [load]);

  const nameOf = (row: BoardRow) => (row.you ? t('board.you') : row.name || t('board.player'));

  return (
    <Screen>
      <Header
        title={t('board.title')}
        onBack={() => navigation.goBack()}
        backLabel={t('common.back')}
      />
      {state === 'loading' && <ActivityIndicator size="large" color={colors.primary} />}
      {state === 'offline' && (
        <View style={styles.card}>
          <Text style={styles.icon}>📡</Text>
          <Text style={styles.info}>{t('board.offline')}</Text>
          <BigButton icon="🔄" label={t('board.retry')} variant="secondary" onPress={load} />
        </View>
      )}
      {state === 'ready' && board && (
        <>
          <Text style={styles.week}>{t('board.week', { week: board.week })}</Text>
          <View style={[styles.card, styles.me]}>
            <Text style={styles.meText}>
              {board.you ? t('board.yourPlace', { rank: board.you.rank }) : t('board.noPlace')}
            </Text>
          </View>
          {board.top.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.icon}>🏆</Text>
              <Text style={styles.info}>{t('board.empty')}</Text>
            </View>
          ) : (
            board.top.map((row, i) => (
              <Animated.View
                key={`${row.rank}-${i}`}
                entering={motion(FadeInDown.delay(Math.min(i, 10) * 60))}
                style={[styles.row, row.you && styles.rowYou, row.rank <= 3 && styles.rowTop]}
                accessible
                accessibilityLabel={`${row.rank}. ${nameOf(row)}, ${t('board.wins', {
                  wins: row.wins,
                })}`}
              >
                <Text style={styles.rank}>{MEDALS[row.rank] ?? `${row.rank}`}</Text>
                <Text style={styles.avatar}>{row.avatar}</Text>
                <Text style={styles.name} numberOfLines={1}>
                  {nameOf(row)}
                </Text>
                <Text style={styles.wins}>{t('board.wins', { wins: row.wins })}</Text>
              </Animated.View>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.s,
    padding: spacing.m,
    alignItems: 'center',
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  icon: { fontSize: 44, lineHeight: 56 },
  info: { ...typography.body, color: colors.ink, textAlign: 'center' },
  week: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  me: { backgroundColor: '#EEF0FB', borderColor: colors.secondary },
  meText: { ...typography.heading, fontSize: 18, color: colors.secondary, textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    minHeight: 60,
    paddingHorizontal: spacing.m,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.backgroundDeep,
    backgroundColor: colors.surface,
  },
  rowTop: { borderColor: colors.marigold, backgroundColor: '#FFF6DC' },
  rowYou: { borderColor: colors.secondary, borderWidth: 3 },
  rank: {
    width: 40,
    fontFamily: fonts.extrabold,
    fontSize: 20,
    lineHeight: 28,
    color: colors.ink,
    textAlign: 'center',
  },
  avatar: { fontSize: 26, lineHeight: 34 },
  name: { flex: 1, fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.ink },
  wins: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.primary },
});
