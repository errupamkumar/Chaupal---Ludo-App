import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import type { RootStackParamList } from '../../../app/navigation';
import { BigButton } from '../../../core/design/BigButton';
import { Screen } from '../../../core/design/Screen';
import { colors, spacing, typography } from '../../../core/design/tokens';
import { newOfflineSeed } from '../../core/seed';
import { SEAT_COLORS } from '../board/geometry';
import { finalRanking, matchCleared, offlineMatchStarted } from '../match/ludoMatchSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'LudoResult'>;

export function LudoResultScreen({ navigation }: Props) {
  const match = useAppSelector(state => state.ludoMatch);
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const ranking = finalRanking(match) ?? [];
  const game = match.game;

  const name = (player: number) =>
    match.controllers[player] === 'human' ? t('ludo.you') : t('ludo.computer', { number: player });
  const winner = ranking[0];
  const headline =
    winner === undefined
      ? t('result.title')
      : match.controllers[winner] === 'human'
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
    <Screen>
      <Text style={styles.title}>{t('result.title')}</Text>
      <Text style={styles.headline} testID="result-headline">
        {headline}
      </Text>
      {ranking.map((player, index) => {
        const seat = game?.seats[player] ?? 0;
        return (
          <View
            key={player}
            style={[styles.row, { borderColor: colors.seat[SEAT_COLORS[seat] ?? 'red'] }]}
          >
            <Text style={styles.place}>{t('result.place', { place: index + 1 })}</Text>
            <Text style={styles.name}>{name(player)}</Text>
          </View>
        );
      })}
      <BigButton icon="🔁" label={t('result.playAgain')} onPress={playAgain} testID="play-again" />
      <BigButton
        icon="🏠"
        label={t('result.home')}
        variant="plain"
        onPress={goHome}
        testID="go-home"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.title, color: colors.primary, textAlign: 'center' },
  headline: { ...typography.heading, color: colors.ink, textAlign: 'center' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 4,
    borderRadius: 12,
    padding: spacing.m,
    backgroundColor: colors.surface,
  },
  place: { ...typography.body, color: colors.inkMuted },
  name: { ...typography.body, color: colors.ink },
});
