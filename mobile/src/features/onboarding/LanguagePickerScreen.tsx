import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { APP_DEVELOPER } from '../../core/app/appInfo';
import { BigButton, type ButtonVariant } from '../../core/design/BigButton';
import { ChaupalEmblem } from '../../core/design/ChaupalEmblem';
import { DieFace } from '../../core/design/DieFace';
import { MiniBoard } from '../../core/design/MiniBoard';
import { Screen } from '../../core/design/Screen';
import { colors, fonts, spacing, typography } from '../../core/design/tokens';
import { setLanguage } from '../../core/i18n/i18n';
import { LANGUAGES, type LanguageCode } from '../../core/i18n/languages';
import { markWelcomed } from '../home/welcome';
import { languageChosen } from '../settings/settingsSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'Language'>;

const VARIANTS: Record<LanguageCode, ButtonVariant> = {
  hi: 'primary',
  bho: 'leaf',
  en: 'secondary',
};

/** A peek at the game under the buttons: a tilted board between two dice. Decorative only. */
function GamePeek({ width }: { width: number }) {
  const board = Math.min(220, Math.round(width * 0.52));
  const die = Math.round(board * 0.3);
  return (
    <View style={styles.peek} accessible={false} importantForAccessibility="no-hide-descendants">
      <DieFace value={6} size={die} style={styles.dieLeft} />
      <View style={styles.board}>
        <MiniBoard size={board} />
      </View>
      <DieFace value={3} size={die} style={styles.dieRight} />
    </View>
  );
}

/**
 * FR-02: the language picker on first launch (redesign step 11): the Chaupal emblem with sun rays,
 * three big language buttons, each with its letter and its name in both scripts, a peek at the
 * game, and the maker's credit. Choosing a language stands in for this launch's welcome on Home.
 * No voice samples: the owner removed spoken words from the app (2026-12-13).
 */
export function LanguagePickerScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const current = useAppSelector(state => state.settings.language);

  const choose = (code: LanguageCode) => {
    setLanguage(code);
    dispatch(languageChosen(code));
    markWelcomed();
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };

  return (
    <Screen toran>
      <View style={styles.emblem}>
        <ChaupalEmblem
          width={Math.min(260, width * 0.66)}
          rays
          sub={t('language.emblemSub')}
          label={t('appName')}
        />
      </View>
      <View style={styles.heading}>
        <Text style={styles.title} accessibilityRole="header">
          {t('language.title')}
        </Text>
        <Text style={styles.hint}>{t('language.subtitle')}</Text>
      </View>
      {LANGUAGES.map(language => (
        <BigButton
          key={language.code}
          icon={language.glyph}
          label={language.nativeName}
          subtitle={language.otherName}
          a11yLabel={language.nativeName}
          extraIcon={language.code === current ? '✓' : undefined}
          variant={VARIANTS[language.code]}
          size="l"
          onPress={() => choose(language.code)}
          testID={`language-${language.code}`}
        />
      ))}
      <Text style={styles.credit}>{t('language.credit', { name: APP_DEVELOPER })}</Text>
      <GamePeek width={width} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  emblem: { alignItems: 'center' },
  heading: { alignItems: 'center', gap: 2 },
  title: { ...typography.title, color: colors.ink, textAlign: 'center' },
  hint: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  credit: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  peek: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.s,
    gap: spacing.s,
  },
  board: { transform: [{ rotate: '-7deg' }] },
  dieLeft: { transform: [{ rotate: '-14deg' }] },
  dieRight: { transform: [{ rotate: '12deg' }], marginTop: spacing.xl },
});
