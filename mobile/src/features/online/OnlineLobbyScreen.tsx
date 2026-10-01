import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput } from 'react-native';
import { useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { BigButton } from '../../core/design/BigButton';
import { Screen } from '../../core/design/Screen';
import { colors, sizes, spacing, typography } from '../../core/design/tokens';
import { QUICK_CONFIG } from '../../games/ludo/match/presets';
import { useOnlineService } from './OnlineServiceContext';

type Props = NativeStackScreenProps<RootStackParamList, 'OnlineLobby'>;

const KNOWN_ERRORS = ['OFFLINE', 'ROOM_NOT_FOUND', 'ROOM_FULL'];

/** FR-07: create a private room and share its 6-digit code, or join a friend's room. */
export function OnlineLobbyScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const service = useOnlineService();
  const online = useAppSelector(state => state.online);
  const [code, setCode] = useState('');

  useEffect(() => {
    if (online.phase === 'playing') {
      navigation.replace('OnlineGame');
    }
  }, [online.phase, navigation]);

  const errorKey = online.error
    ? KNOWN_ERRORS.includes(online.error)
      ? `online.errors.${online.error}`
      : 'online.errors.generic'
    : null;

  return (
    <Screen>
      <Text style={styles.title}>{t('online.playFriend')}</Text>
      {errorKey && (
        <Text style={styles.error} accessibilityRole="alert">
          {t(errorKey)}
        </Text>
      )}
      {online.phase === 'connecting' && <Text style={styles.info}>{t('online.connecting')}</Text>}
      {online.phase === 'waiting' && online.code && (
        <>
          <Text style={styles.info}>{t('online.shareCode', { code: '' })}</Text>
          <Text style={styles.code} testID="room-code" selectable>
            {online.code}
          </Text>
          <Text style={styles.info}>{t('online.waiting')}</Text>
        </>
      )}
      {(online.phase === 'idle' || online.error) && (
        <>
          <BigButton
            icon="➕"
            label={t('online.create')}
            onPress={() => {
              service.createRoom(QUICK_CONFIG).catch(() => undefined);
            }}
            testID="create-room"
          />
          <TextInput
            value={code}
            onChangeText={text => setCode(text.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="000000"
            accessibilityLabel={t('online.codeLabel')}
            style={styles.input}
            testID="room-code-input"
          />
          <BigButton
            icon="🔑"
            label={t('online.join')}
            variant="secondary"
            disabled={code.length !== 6}
            onPress={() => {
              service.joinRoom(code).catch(() => undefined);
            }}
            testID="join-room"
          />
        </>
      )}
      <BigButton
        icon="🏠"
        label={t('result.home')}
        variant="plain"
        onPress={() => {
          service.leave();
          navigation.navigate('Home');
        }}
        testID="online-home"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.heading, color: colors.primary, textAlign: 'center' },
  info: { ...typography.body, color: colors.ink, textAlign: 'center' },
  error: { ...typography.body, color: colors.seat.red, textAlign: 'center' },
  code: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: 8,
    color: colors.ink,
    textAlign: 'center',
  },
  input: {
    minHeight: sizes.bigButtonHeight,
    borderWidth: 3,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
    fontSize: 32,
    letterSpacing: 6,
    textAlign: 'center',
    color: colors.ink,
    paddingHorizontal: spacing.m,
  },
});
