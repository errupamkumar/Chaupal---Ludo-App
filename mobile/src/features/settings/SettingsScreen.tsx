import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { withTap } from '../../core/audio/sounds';
import { useTapSound } from '../../core/audio/useAudio';
import { APP_DEVELOPER } from '../../core/app/appInfo';
import { BigButton } from '../../core/design/BigButton';
import { Header } from '../../core/design/Header';
import { MiniBoard } from '../../core/design/MiniBoard';
import { Screen } from '../../core/design/Screen';
import { Section } from '../../core/design/Section';
import { Toggle } from '../../core/design/Toggle';
import {
  BOARD_LOOKS,
  colors,
  fonts,
  radii,
  sizes,
  spacing,
  typography,
} from '../../core/design/tokens';
import { setLanguage } from '../../core/i18n/i18n';
import { LANGUAGES, type LanguageCode } from '../../core/i18n/languages';
import NativeChaupal from '../../core/native/NativeChaupal';
import { SERVER_SETTING_VISIBLE } from '../../core/network/endpoints';
import { checkServer } from '../../core/network/serverCheck';
import {
  BOARD_THEMES,
  languageChosen,
  normaliseServerUrl,
  serverUrlChosen,
  settingToggled,
  themeChosen,
  type Toggle as ToggleKey,
} from './settingsSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

type Check = 'idle' | 'checking' | 'ok' | 'fail' | 'invalid';

/** One settings row that is a switch: a picture disc, the name and the on/off look. */
function SwitchRow({
  icon,
  label,
  value,
  onToggle,
  testID,
}: {
  icon: string;
  label: string;
  value: boolean;
  onToggle: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={withTap(onToggle)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.disc, !value && styles.discOff]}>
        <Text style={styles.discIcon}>{icon}</Text>
      </View>
      <Text style={styles.rowLabel} numberOfLines={2}>
        {label}
      </Text>
      <Toggle value={value} onValueChange={onToggle} testID={testID} />
    </Pressable>
  );
}

/**
 * Settings (redesign step 13): cards of big rows, each row tappable as a whole. Sound, music and
 * vibration switches; the three languages as chips (the change is immediate); the board looks as
 * small pictures; how to play; (developer builds only) the game server; and About with the
 * version, the developer credit and the privacy line. Nothing here is "coming soon".
 */
export function SettingsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const tap = useTapSound();
  const { width } = useWindowDimensions();
  const settings = useAppSelector(state => state.settings);
  const [server, setServer] = useState(settings.serverUrl ?? '');
  const [check, setCheck] = useState<Check>('idle');
  const version = NativeChaupal?.getConstants().appVersion ?? '1.0';
  // Three board pictures side by side inside a card (screen and card padding, two gaps, borders).
  const boardSize = Math.max(
    56,
    Math.min(120, Math.floor((width - 4 * spacing.m - 2 * spacing.s) / 3) - 20),
  );

  const toggles: { key: ToggleKey; icon: string; label: string }[] = [
    { key: 'sound', icon: '🔊', label: t('settings.sound') },
    { key: 'music', icon: '🎵', label: t('settings.music') },
    { key: 'haptics', icon: '📳', label: t('settings.haptics') },
  ];

  const chooseLanguage = (code: LanguageCode) => {
    tap();
    if (code === settings.language) {
      return;
    }
    setLanguage(code);
    dispatch(languageChosen(code));
  };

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

      <Section title={t('settings.soundCard')}>
        {toggles.map(toggle => (
          <SwitchRow
            key={toggle.key}
            icon={toggle.icon}
            label={toggle.label}
            value={settings[toggle.key]}
            onToggle={() => dispatch(settingToggled(toggle.key))}
            testID={`toggle-${toggle.key}`}
          />
        ))}
      </Section>

      <Section title={t('settings.language')}>
        <View style={styles.chips} accessibilityRole="radiogroup" testID="settings-language">
          {LANGUAGES.map(language => {
            const on = language.code === settings.language;
            return (
              <Pressable
                key={language.code}
                accessibilityRole="radio"
                accessibilityLabel={language.nativeName}
                accessibilityState={{ selected: on }}
                onPress={() => chooseLanguage(language.code)}
                style={({ pressed }) => [
                  styles.chip,
                  on && styles.chipOn,
                  pressed && styles.pressed,
                ]}
                testID={`settings-language-${language.code}`}
              >
                <Text style={styles.chipText}>
                  {language.glyph} {language.nativeName}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Section title={t('settings.theme')}>
        <View style={styles.looks} accessibilityRole="radiogroup" testID="theme">
          {BOARD_THEMES.map(theme => {
            const on = theme === settings.theme;
            const name = t(`settings.themes.${theme}`);
            return (
              <Pressable
                key={theme}
                accessibilityRole="radio"
                accessibilityLabel={name}
                accessibilityState={{ selected: on }}
                onPress={() => {
                  tap();
                  dispatch(themeChosen(theme));
                }}
                style={({ pressed }) => [
                  styles.look,
                  on && styles.lookOn,
                  pressed && styles.pressed,
                ]}
                testID={`theme-${theme}`}
              >
                <MiniBoard size={boardSize} look={BOARD_LOOKS[theme]} />
                <Text style={styles.lookName} numberOfLines={2}>
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('help.title')}
        onPress={() => {
          tap();
          navigation.navigate('HowToPlay', {});
        }}
        style={({ pressed }) => [styles.card, styles.row, pressed && styles.pressed]}
        testID="settings-howto"
      >
        <View style={styles.disc}>
          <Text style={styles.discIcon}>❓</Text>
        </View>
        <Text style={styles.rowLabel} numberOfLines={2}>
          {t('help.title')}
        </Text>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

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

      <View style={[styles.card, styles.about]}>
        <View style={styles.aboutHead}>
          <Text style={styles.aboutTitle} accessibilityRole="header" numberOfLines={2}>
            ℹ️ {t('settings.about')}
          </Text>
          <Text style={styles.hint}>
            {t('appName')} · {t('settings.version', { version })}
          </Text>
        </View>
        <View style={styles.divider} />
        <View
          style={styles.developer}
          accessible
          accessibilityLabel={`${t('settings.developer')}: ${APP_DEVELOPER}`}
          testID="settings-developer"
        >
          <View style={[styles.disc, styles.developerDisc]}>
            <Text style={styles.discIcon}>👨‍💻</Text>
          </View>
          <View style={styles.developerTexts}>
            <Text style={styles.hint}>{t('settings.developer')}</Text>
            <Text style={styles.developerName}>{APP_DEVELOPER}</Text>
          </View>
        </View>
        <Text style={styles.hint}>🔒 {t('settings.privacy')}</Text>
      </View>
    </Screen>
  );
}

const DISC = 48;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    minHeight: 64,
    borderRadius: radii.m,
  },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.marigold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discOff: { backgroundColor: colors.backgroundDeep },
  discIcon: { fontSize: 24, lineHeight: 30, textAlign: 'center' },
  rowLabel: { ...typography.label, fontSize: 18, lineHeight: 26, color: colors.ink, flex: 1 },
  chevron: { fontFamily: fonts.bold, fontSize: 40, lineHeight: 48, color: colors.inkMuted },
  pressed: { opacity: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  chip: {
    minHeight: 52,
    paddingHorizontal: spacing.s + 4,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.marigold, borderWidth: 3 },
  chipText: { ...typography.label, fontSize: 17, lineHeight: 28, color: colors.ink },
  looks: { flexDirection: 'row', gap: spacing.s },
  look: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xs + 2,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  lookOn: { backgroundColor: colors.marigold, borderWidth: 4, padding: spacing.xs },
  lookName: { ...typography.label, color: colors.ink, textAlign: 'center' },
  // The same card as Section, for the rows that are not a titled group.
  card: {
    padding: spacing.m,
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  about: { gap: spacing.s },
  aboutHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.s },
  aboutTitle: { ...typography.heading, fontSize: 18, lineHeight: 26, color: colors.ink, flex: 1 },
  divider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.inkMuted,
    opacity: 0.5,
  },
  developer: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, minHeight: 64 },
  developerDisc: {
    backgroundColor: colors.backgroundDeep,
    borderColor: colors.marigold,
    borderWidth: 3,
  },
  developerTexts: { flex: 1 },
  developerName: { ...typography.heading, color: colors.ink },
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
