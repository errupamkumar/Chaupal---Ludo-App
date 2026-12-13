import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { Screen } from '../../core/design/Screen';
import { Title } from '../../core/design/Title';
import { colors, fonts, radii, spacing, typography } from '../../core/design/tokens';
import { setLanguage } from '../../core/i18n/i18n';
import { LANGUAGES, type LanguageCode } from '../../core/i18n/languages';
import { markWelcomed } from '../home/welcome';
import { languageChosen } from '../settings/settingsSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'Language'>;

const ACCENTS: Record<LanguageCode, string> = {
  hi: colors.primary,
  bho: colors.leaf,
  en: colors.secondary,
};

/**
 * FR-02: language picker on first launch. Choosing a language stands in for this launch's welcome
 * on Home. No voice: the owner removed spoken words from the app (2026-12-13).
 */
export function LanguagePickerScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const current = useAppSelector(state => state.settings.language);

  const choose = (code: LanguageCode) => {
    setLanguage(code);
    dispatch(languageChosen(code));
    markWelcomed();
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };

  return (
    <Screen toran>
      <Title text="चौपाल" subtitle={t('language.title')} />
      <Text style={styles.hint}>{t('language.subtitle')}</Text>
      {LANGUAGES.map(language => {
        const selected = language.code === current;
        const accent = ACCENTS[language.code];
        return (
          <View key={language.code} style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={language.nativeName}
              accessibilityState={{ selected }}
              onPress={() => choose(language.code)}
              testID={`language-${language.code}`}
              style={({ pressed }) => [
                styles.card,
                { borderColor: accent },
                selected && { backgroundColor: colors.backgroundDeep },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.swatch, { backgroundColor: accent }]}>
                <Text style={styles.swatchText}>{language.nativeName.slice(0, 1)}</Text>
              </View>
              <Text style={styles.name}>{language.nativeName}</Text>
              {selected && <Text style={styles.tick}>✓</Text>}
            </Pressable>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { ...typography.body, color: colors.inkMuted, textAlign: 'center' },
  row: { flexDirection: 'row', gap: spacing.s, alignItems: 'center' },
  card: {
    flex: 1,
    minHeight: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingHorizontal: spacing.m,
    borderRadius: radii.l,
    borderWidth: 3,
    backgroundColor: colors.surface,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  swatch: {
    width: 52,
    height: 52,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchText: { fontFamily: fonts.extrabold, fontSize: 26, color: colors.inkOnDark },
  name: { ...typography.title, fontSize: 26, color: colors.ink, flex: 1 },
  tick: { fontFamily: fonts.extrabold, fontSize: 28, color: colors.leaf },
});
