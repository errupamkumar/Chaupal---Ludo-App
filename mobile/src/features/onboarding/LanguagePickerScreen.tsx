import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useAppDispatch } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { BigButton } from '../../core/design/BigButton';
import { Screen } from '../../core/design/Screen';
import { colors, spacing, typography } from '../../core/design/tokens';
import { resources, setLanguage } from '../../core/i18n/i18n';
import { LANGUAGES, type LanguageCode } from '../../core/i18n/languages';
import { silentVoicePrompter } from '../../core/voice/voicePrompter';
import { languageChosen } from '../settings/settingsSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'Language'>;

/** FR-02: language picker on first launch, with a voice sample per language. */
export function LanguagePickerScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();

  const choose = (code: LanguageCode) => {
    setLanguage(code);
    dispatch(languageChosen(code));
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };

  return (
    <Screen>
      <Text style={styles.title}>चौपाल · Chaupal</Text>
      <Text style={styles.subtitle}>{t('language.title')}</Text>
      {LANGUAGES.map(language => (
        <View key={language.code} style={styles.row}>
          <View style={styles.choice}>
            <BigButton
              icon="🗣️"
              label={language.nativeName}
              onPress={() => choose(language.code)}
              testID={`language-${language.code}`}
            />
          </View>
          <BigButton
            icon="🔊"
            label=""
            variant="plain"
            onPress={() =>
              silentVoicePrompter.speak(
                resources[language.code].translation.language.sample,
                language.code,
              )
            }
            testID={`listen-${language.code}`}
          />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.title, color: colors.primary, textAlign: 'center', marginTop: spacing.l },
  subtitle: { ...typography.heading, color: colors.ink, textAlign: 'center' },
  row: { flexDirection: 'row', gap: spacing.s, alignItems: 'center' },
  choice: { flex: 1 },
});
