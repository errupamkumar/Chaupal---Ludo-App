import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { BigButton } from '../../core/design/BigButton';
import { Screen } from '../../core/design/Screen';
import { Title } from '../../core/design/Title';
import { colors, radii, sizes, spacing, typography } from '../../core/design/tokens';
import { LANGUAGES } from '../../core/i18n/languages';
import { newOfflineSeed } from '../../games/core/seed';
import { isTerminal } from '../../games/ludo/engine/ludo';
import { offlineMatchStarted } from '../../games/ludo/match/ludoMatchSlice';
import {
  CLASSIC_VS_COMPUTER,
  QUICK_VS_COMPUTER,
  type MatchSetup,
} from '../../games/ludo/match/presets';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const game = useAppSelector(state => state.ludoMatch.game);
  const language = useAppSelector(state => state.settings.language);
  const canResume = game !== null && !isTerminal(game);
  const languageName = LANGUAGES.find(l => l.code === language)?.nativeName ?? '';

  const start = (setup: MatchSetup) => {
    dispatch(offlineMatchStarted({ ...setup, seed: newOfflineSeed() }));
    navigation.navigate('LudoGame');
  };

  return (
    <Screen toran>
      <Title text={t('appName')} subtitle={t('home.greeting')} />
      <Text style={styles.question}>{t('home.question')}</Text>
      {canResume && (
        <BigButton
          icon="▶️"
          label={t('home.resume')}
          subtitle={t('home.resumeSub')}
          variant="marigold"
          onPress={() => navigation.navigate('LudoGame')}
          testID="resume"
        />
      )}
      <BigButton
        icon="🎲"
        label={t('home.quickTitle')}
        subtitle={t('home.quickSub')}
        onPress={() => start(QUICK_VS_COMPUTER)}
        testID="play-quick"
      />
      <BigButton
        icon="👨‍👩‍👦"
        label={t('home.classicTitle')}
        subtitle={t('home.classicSub')}
        variant="leaf"
        onPress={() => start(CLASSIC_VS_COMPUTER)}
        testID="play-classic"
      />
      <BigButton
        icon="🤝"
        label={t('online.playFriend')}
        subtitle={t('online.playFriendSub')}
        variant="secondary"
        onPress={() => navigation.navigate('OnlineLobby')}
        testID="play-online"
      />
      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.changeLanguage')}
          onPress={() => navigation.navigate('Language')}
          style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
          testID="change-language"
        >
          <Text style={styles.chipIcon}>🗣️</Text>
          <Text style={styles.chipText}>
            {t('home.changeLanguage')}: {languageName}
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  question: {
    ...typography.heading,
    color: colors.inkMuted,
    marginTop: spacing.s,
  },
  footer: { alignItems: 'center', marginTop: spacing.s },
  chip: {
    minHeight: sizes.minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingHorizontal: spacing.m,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipPressed: { backgroundColor: colors.backgroundDeep },
  chipIcon: { fontSize: 20 },
  chipText: { ...typography.body, color: colors.ink },
});
