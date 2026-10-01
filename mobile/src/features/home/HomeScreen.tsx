import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { BigButton } from '../../core/design/BigButton';
import { Screen } from '../../core/design/Screen';
import { colors, typography } from '../../core/design/tokens';
import { newOfflineSeed } from '../../games/core/seed';
import { isTerminal } from '../../games/ludo/engine/ludo';
import { offlineMatchStarted } from '../../games/ludo/match/ludoMatchSlice';
import { CLASSIC_VS_COMPUTER, QUICK_VS_COMPUTER } from '../../games/ludo/match/presets';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const game = useAppSelector(state => state.ludoMatch.game);
  const canResume = game !== null && !isTerminal(game);

  const start = (setup: typeof QUICK_VS_COMPUTER) => {
    dispatch(offlineMatchStarted({ ...setup, seed: newOfflineSeed() }));
    navigation.navigate('LudoGame');
  };

  return (
    <Screen>
      <Text style={styles.title}>{t('appName')}</Text>
      <Text style={styles.greeting}>{t('home.greeting')}</Text>
      {canResume && (
        <BigButton
          icon="▶️"
          label={t('home.resume')}
          variant="secondary"
          onPress={() => navigation.navigate('LudoGame')}
          testID="resume"
        />
      )}
      <BigButton
        icon="🎲"
        label={t('home.quick')}
        onPress={() => start(QUICK_VS_COMPUTER)}
        testID="play-quick"
      />
      <BigButton
        icon="👥"
        label={t('home.classic')}
        onPress={() => start(CLASSIC_VS_COMPUTER)}
        testID="play-classic"
      />
      <BigButton
        icon="📶"
        label={t('online.playFriend')}
        variant="secondary"
        onPress={() => navigation.navigate('OnlineLobby')}
        testID="play-online"
      />
      <BigButton
        icon="🌐"
        label={t('home.changeLanguage')}
        variant="plain"
        onPress={() => navigation.navigate('Language')}
        testID="change-language"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.title, color: colors.primary, textAlign: 'center' },
  greeting: { ...typography.heading, color: colors.ink, textAlign: 'center' },
});
