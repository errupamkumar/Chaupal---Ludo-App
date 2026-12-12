import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { BigButton } from '../../core/design/BigButton';
import { ChoiceChips, type Choice } from '../../core/design/ChoiceChips';
import { Header } from '../../core/design/Header';
import { Screen } from '../../core/design/Screen';
import { Section } from '../../core/design/Section';
import {
  BOARD_LOOKS,
  colors,
  fonts,
  radii,
  sizes,
  spacing,
  typography,
} from '../../core/design/tokens';
import { LANGUAGES } from '../../core/i18n/languages';
import NativeChaupal from '../../core/native/NativeChaupal';
import { SERVER_SETTING_VISIBLE } from '../../core/network/endpoints';
import { checkServer } from '../../core/network/serverCheck';
import { voice, type VoicePrompter } from '../../core/voice/voicePrompter';
import {
  BOARD_THEMES,
  normaliseServerUrl,
  serverUrlChosen,
  settingToggled,
  themeChosen,
  type BoardTheme,
  type Toggle,
} from './settingsSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

type Check = 'idle' | 'checking' | 'ok' | 'fail' | 'invalid';

/**
 * Whether the phone can read `language` aloud: null while asking. Asks again whenever the app comes
 * back to the front, e.g. after the player downloads the voice in the phone's settings.
 */
function useVoiceReady(language: string, prompter: VoicePrompter = voice): boolean | null {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const ask = () => {
      prompter.canSpeak(language).then(ok => {
        if (alive) {
          setReady(ok);
        }
      });
    };
    ask();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        ask();
      }
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, [language, prompter]);
  return ready;
}

/** Sound, music, vibration, language, board look and (advanced) the game server address. */
export function SettingsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const tap = useTapSound();
  const settings = useAppSelector(state => state.settings);
  const [server, setServer] = useState(settings.serverUrl ?? '');
  const [check, setCheck] = useState<Check>('idle');
  const languageName = LANGUAGES.find(l => l.code === settings.language)?.nativeName ?? '';
  const version = NativeChaupal?.getConstants().appVersion ?? '1.0';
  const voiceReady = useVoiceReady(settings.language ?? 'hi');
  const voiceMissing = settings.sound && settings.voice && voiceReady === false;

  const toggles: { key: Toggle; icon: string; label: string; hint?: string }[] = [
    { key: 'sound', icon: '🔊', label: t('settings.sound') },
    { key: 'music', icon: '🎵', label: t('settings.music') },
    { key: 'voice', icon: '🎙️', label: t('settings.voice'), hint: t('settings.voiceHint') },
    { key: 'haptics', icon: '📳', label: t('settings.haptics') },
  ];
  const themeChoices: Choice<BoardTheme>[] = BOARD_THEMES.map(theme => ({
    value: theme,
    label: t(`settings.themes.${theme}`),
    swatch: BOARD_LOOKS[theme].frame,
  }));

  const saveServer = () => {
    tap();
    const typed = server.trim();
    const url = normaliseServerUrl(typed);
    if (typed !== '' && url === null) {
      setCheck('invalid');
      return;
    }
    dispatch(serverUrlChosen(url));
    setServer(url ?? '');
    setCheck('idle');
  };

  const testServer = async () => {
    tap();
    const url = normaliseServerUrl(server);
    if (server.trim() !== '' && url === null) {
      setCheck('invalid');
      return;
    }
    setCheck('checking');
    setCheck((await checkServer(url)) ? 'ok' : 'fail');
  };

  const checkText: Record<Check, string> = {
    idle: settings.serverUrl ? '' : t('settings.serverDefault'),
    checking: '…',
    ok: t('settings.serverOk'),
    fail: t('settings.serverFail'),
    invalid: t('settings.serverInvalid'),
  };

  return (
    <Screen>
      <Header
        title={t('settings.title')}
        onBack={() => navigation.goBack()}
        backLabel={t('common.back')}
      />

      <Section title={t('settings.sound')} icon="🎚️">
        {toggles.map(toggle => (
          <View key={toggle.key} style={styles.toggleRow}>
            <Text style={styles.toggleIcon}>{toggle.icon}</Text>
            <View style={styles.toggleTexts}>
              <Text style={styles.toggleText}>{toggle.label}</Text>
              {toggle.hint ? <Text style={styles.hint}>{toggle.hint}</Text> : null}
            </View>
            <Switch
              value={settings[toggle.key]}
              onValueChange={() => {
                dispatch(settingToggled(toggle.key));
              }}
              trackColor={{ true: colors.leaf, false: colors.backgroundDeep }}
              thumbColor={colors.surface}
              accessibilityLabel={toggle.label}
              testID={`toggle-${toggle.key}`}
            />
          </View>
        ))}
        {voiceMissing ? (
          <View style={styles.voiceMissing} testID="voice-missing">
            <Text style={styles.voiceMissingText}>
              {t('settings.voiceMissing', { language: languageName })}
            </Text>
            <BigButton
              icon="⬇️"
              label={t('settings.voiceInstall')}
              variant="secondary"
              onPress={() => {
                tap();
                voice.openSettings();
              }}
              testID="voice-install"
            />
          </View>
        ) : null}
      </Section>

      <Section title={t('settings.language')} icon="🗣️">
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tap();
            navigation.navigate('Language');
          }}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          testID="settings-language"
        >
          <Text style={styles.toggleLabel}>{languageName}</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      </Section>

      <Section title={t('settings.theme')} icon="🎨">
        <ChoiceChips
          choices={themeChoices}
          value={settings.theme}
          onChange={theme => {
            tap();
            dispatch(themeChosen(theme));
          }}
          accent={colors.secondary}
          testID="theme"
        />
      </Section>

      {SERVER_SETTING_VISIBLE ? (
        <Section title={t('settings.server')} icon="📡">
          <Text style={styles.hint}>{t('settings.serverHint')}</Text>
          <TextInput
            value={server}
            onChangeText={text => {
              setServer(text);
              setCheck('idle');
            }}
            placeholder={t('settings.serverPlaceholder')}
            placeholderTextColor={colors.inkMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
            accessibilityLabel={t('settings.server')}
            testID="server-url"
          />
          <View style={styles.buttons}>
            <View style={styles.button}>
              <BigButton
                icon="💾"
                label={t('settings.serverSave')}
                variant="secondary"
                onPress={saveServer}
                testID="server-save"
              />
            </View>
            <View style={styles.button}>
              <BigButton
                icon="🔍"
                label={t('settings.serverTest')}
                variant="plain"
                onPress={testServer}
                testID="server-test"
              />
            </View>
          </View>
          {checkText[check] ? (
            <Text
              style={[
                styles.check,
                check === 'ok' && { color: colors.leaf },
                (check === 'fail' || check === 'invalid') && { color: colors.danger },
              ]}
              accessibilityLiveRegion="polite"
            >
              {checkText[check]}
            </Text>
          ) : null}
        </Section>
      ) : null}

      <Section title={t('settings.about')} icon="ℹ️">
        <Text style={styles.hint}>
          {t('appName')} · {t('settings.version', { version })}
        </Text>
        <Text style={styles.hint}>🔒 {t('settings.privacy')}</Text>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    minHeight: sizes.minTouch,
  },
  toggleIcon: { fontSize: 22, width: 30, textAlign: 'center' },
  toggleLabel: { ...typography.body, color: colors.ink, flex: 1 },
  toggleTexts: { flex: 1 },
  toggleText: { ...typography.body, color: colors.ink },
  voiceMissing: {
    gap: spacing.s,
    padding: spacing.s,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.marigold,
    backgroundColor: '#FFF6DC',
  },
  voiceMissingText: { ...typography.body, color: colors.ink },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: sizes.minTouch,
    paddingHorizontal: spacing.s,
    borderRadius: radii.m,
    backgroundColor: colors.background,
  },
  chevron: { fontFamily: fonts.bold, fontSize: 26, color: colors.inkMuted },
  pressed: { opacity: 0.8 },
  hint: { ...typography.caption, color: colors.inkMuted },
  input: {
    minHeight: sizes.minTouch + 4,
    paddingHorizontal: spacing.m,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.backgroundDeep,
    backgroundColor: colors.background,
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: colors.ink,
  },
  buttons: { flexDirection: 'row', gap: spacing.s },
  button: { flex: 1 },
  check: { ...typography.body, color: colors.inkMuted, textAlign: 'center' },
});
