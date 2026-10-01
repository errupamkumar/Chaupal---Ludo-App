import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import type { RootStackParamList } from '../../../app/navigation';
import { BigButton } from '../../../core/design/BigButton';
import { Confetti } from '../../../core/design/Confetti';
import { Screen } from '../../../core/design/Screen';
import { colors, radii, spacing, typography } from '../../../core/design/tokens';
import { newOfflineSeed } from '../../core/seed';
import { SEAT_COLORS } from '../board/geometry';
import { finalRanking, matchCleared, offlineMatchStarted } from '../match/ludoMatchSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'LudoResult'>;

const MEDALS = ['🥇', '🥈', '🥉', '🎖️'];

export function LudoResultScreen({ navigation }: Props) {
  const match = useAppSelector(state => state.ludoMatch);
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const ranking = finalRanking(match) ?? [];
  const game = match.game;

  const name = (player: number) =>
    match.controllers[player] === 'human' ? t('ludo.you') : t('ludo.computer', { number: player });
  const winner = ranking[0];
  const youWon = winner !== undefined && match.controllers[winner] === 'human';
  const headline =
    winner === undefined
      ? t('result.title')
      : youWon
      ? t('result.youWon')
      : t('result.otherWon', { name: name(winner) });

  const playAgain = () => {
    if (game) {
      dispatch(
        offlineMatchStarted({
          config: game.config,
          controllers: match.controllers,
          seed: newOfflineSeed(),
        }),
      );
      navigation.replace('LudoGame');
    }
  };

  const goHome = () => {
    dispatch(matchCleared());
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };

  return (
    <View style={styles.fill}>
      <Screen toran>
        <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.hero}>
          <View style={[styles.badge, youWon ? styles.badgeWon : styles.badgeLost]}>
            <Text style={styles.badgeIcon}>{youWon ? '🏆' : '🎲'}</Text>
          </View>
          <Text style={styles.title}>{t('result.title')}</Text>
          <Text style={styles.headline} testID="result-headline" accessibilityRole="header">
            {headline}
          </Text>
          <Text style={styles.cheer}>{youWon ? t('result.cheer') : t('result.tryAgain')}</Text>
        </Animated.View>

        <View style={styles.ranking}>
          {ranking.map((player, index) => {
            const seat = SEAT_COLORS[game?.seats[player] ?? 0] ?? 'red';
            const first = index === 0;
            return (
              <Animated.View
                key={player}
                entering={FadeInDown.delay(250 + index * 120).springify()}
                style={[styles.row, first && styles.rowFirst]}
                accessible
                accessibilityLabel={`${t('result.place', { place: index + 1 })}: ${name(player)}`}
              >
                <Text style={styles.medal}>{MEDALS[index] ?? MEDALS[MEDALS.length - 1]}</Text>
                <View
                  style={[
                    styles.pawn,
                    { backgroundColor: colors.seat[seat], borderColor: colors.seatDark[seat] },
                  ]}
                />
                <Text style={[styles.name, first && styles.nameFirst]} numberOfLines={1}>
                  {name(player)}
                </Text>
                <Text style={styles.place}>{t('result.place', { place: index + 1 })}</Text>
              </Animated.View>
            );
          })}
        </View>

        <BigButton
          icon="🔁"
          label={t('result.playAgain')}
          onPress={playAgain}
          testID="play-again"
        />
        <BigButton
          icon="🏠"
          label={t('result.home')}
          variant="plain"
          onPress={goHome}
          testID="go-home"
        />
      </Screen>
      {youWon && <Confetti />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.s },
  badge: {
    width: 116,
    height: 116,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderBottomWidth: 8,
    marginBottom: spacing.s,
  },
  badgeWon: { backgroundColor: colors.marigold, borderColor: colors.marigoldDark },
  badgeLost: { backgroundColor: colors.surface, borderColor: colors.inkMuted },
  badgeIcon: { fontSize: 58, lineHeight: 76 },
  title: { ...typography.caption, color: colors.inkMuted, textTransform: 'uppercase' },
  headline: { ...typography.title, color: colors.primary, textAlign: 'center' },
  cheer: { ...typography.body, color: colors.ink, textAlign: 'center' },
  ranking: { gap: spacing.s },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    minHeight: 64,
    paddingHorizontal: spacing.m,
    borderRadius: radii.m,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowFirst: { backgroundColor: '#FFF1C7', borderColor: colors.marigoldDark, minHeight: 76 },
  medal: { fontSize: 30, lineHeight: 40 },
  pawn: { width: 26, height: 26, borderRadius: radii.round, borderWidth: 3 },
  name: { ...typography.heading, color: colors.ink, flex: 1 },
  nameFirst: { color: colors.primaryDark },
  place: { ...typography.caption, color: colors.inkMuted },
});
