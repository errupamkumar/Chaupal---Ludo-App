import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Keyboard,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { useAppSelector } from '../../app/hooks';
import { ChoiceChips, type Choice } from '../../core/design/ChoiceChips';
import type { RootStackParamList } from '../../app/navigation';
import { BigButton } from '../../core/design/BigButton';
import { CodeBoxes } from '../../core/design/CodeBoxes';
import { Screen } from '../../core/design/Screen';
import { colors, radii, spacing, typography } from '../../core/design/tokens';
import { roomConfig } from './onlinePresets';
import type { OnlineGameId } from './onlineSlice';
import { useOnlineService } from './OnlineServiceContext';
import { useMotion } from '../../core/design/motion';

type Props = NativeStackScreenProps<RootStackParamList, 'OnlineLobby'>;

const KNOWN_ERRORS = ['OFFLINE', 'ROOM_NOT_FOUND', 'ROOM_FULL'];
const CODE_LENGTH = 6;

/** FR-07: create a private room and share its 6-digit code, or join a friend's room. */
export function OnlineLobbyScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const service = useOnlineService();
  const online = useAppSelector(state => state.online);
  const profile = useAppSelector(state => state.profile);
  const [game, setGame] = useState<OnlineGameId>('ludo');
  const [players, setPlayers] = useState(2);
  const [code, setCode] = useState('');
  const [typing, setTyping] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Whether the window resizes for the keyboard differs across Android versions (edge-to-edge),
  // so instead of panning, the lobby makes room: while typing, only the code card is shown.
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardOpen(false);
      input.current?.blur();
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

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

  const shareCode = (roomCode: string) => {
    // The system share sheet: WhatsApp, SMS, whatever the player uses (no SDK needed).
    Share.share({ message: t('online.shareMessage', { code: roomCode }) }).catch(() => undefined);
  };

  const choosing = online.phase === 'idle' || online.error !== null;
  const me = { name: profile.name, avatar: profile.avatar };
  const gameChoices: Choice<OnlineGameId>[] = [
    { value: 'ludo', label: t('quick.ludo'), icon: '🎲' },
    { value: 'snakes', label: t('quick.snakes'), icon: '🐍' },
  ];
  const playerChoices: Choice<number>[] = [2, 3, 4].map(n => ({
    value: n,
    label: t('room.players', { count: n }),
    icon: n === 2 ? '👥' : n === 3 ? '👨‍👩‍👦' : '👨‍👩‍👧‍👦',
  }));
  const compact = choosing && keyboardOpen;

  const typeCode = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) {
      Keyboard.dismiss(); // the whole code is in: show the Join button
    }
  };

  return (
    <Screen toran>
      {!compact && (
        <View style={styles.header}>
          <Text style={styles.headerIcon}>🤝</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t('online.playFriend')}
          </Text>
          <Text style={styles.subtitle}>{t('online.playFriendSub')}</Text>
        </View>
      )}

      {errorKey && (
        <Animated.View entering={motion(ZoomIn)} style={styles.errorCard}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.error} accessibilityRole="alert">
            {t(errorKey)}
          </Text>
        </Animated.View>
      )}

      {online.phase === 'connecting' && !online.error && (
        <View style={[styles.card, styles.centered]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.info}>{t('online.connecting')}</Text>
        </View>
      )}

      {online.phase === 'waiting' && online.code && (
        <Animated.View entering={motion(ZoomIn.springify().damping(14))} style={styles.card}>
          <Text style={styles.label}>{t('online.yourCode')}</Text>
          <CodeBoxes
            value={online.code}
            length={CODE_LENGTH}
            testID="room-code"
            accessibilityLabel={`${t('online.codeLabel')}: ${online.code.split('').join(' ')}`}
          />
          <BigButton
            icon="📤"
            label={t('online.share')}
            variant="leaf"
            onPress={() => online.code && shareCode(online.code)}
            testID="share-code"
          />
          <View style={styles.waitingRow}>
            <ActivityIndicator color={colors.secondary} />
            <Text style={styles.info}>
              {t('online.waiting')} ({online.players}/{online.capacity})
            </Text>
          </View>
        </Animated.View>
      )}

      {choosing && (
        <Animated.View entering={motion(FadeIn)} layout={LinearTransition} style={styles.choices}>
          {!compact && (
            <>
              <View style={styles.card}>
                <Text style={styles.label}>{t('room.setup')}</Text>
                <ChoiceChips
                  choices={gameChoices}
                  value={game}
                  onChange={setGame}
                  testID="room-game"
                />
                <ChoiceChips
                  choices={playerChoices}
                  value={players}
                  onChange={setPlayers}
                  accent={colors.leaf}
                  testID="room-players"
                />
                <BigButton
                  icon="➕"
                  label={t('online.create')}
                  subtitle={t('online.createSub')}
                  onPress={() => {
                    service
                      .createRoom(game, roomConfig({ game, variant: 'classic', players }), me)
                      .catch(() => undefined);
                  }}
                  testID="create-room"
                />
              </View>
              <View style={styles.divider}>
                <View style={styles.rule} />
                <Text style={styles.or}>{t('online.or')}</Text>
                <View style={styles.rule} />
              </View>
            </>
          )}

          <View style={styles.card}>
            <Text style={styles.label}>{t('online.enterCode')}</Text>
            <View>
              <CodeBoxes
                value={code}
                length={CODE_LENGTH}
                active={typing && code.length < CODE_LENGTH ? code.length : undefined}
              />
              {/* The real input sits invisibly over the tiles: tap anywhere to type. */}
              <TextInput
                ref={input}
                value={code}
                onChangeText={typeCode}
                onFocus={() => setTyping(true)}
                onBlur={() => setTyping(false)}
                keyboardType="number-pad"
                maxLength={CODE_LENGTH}
                caretHidden
                contextMenuHidden
                selectionColor="transparent"
                accessibilityLabel={t('online.codeLabel')}
                style={styles.hiddenInput}
                testID="room-code-input"
              />
            </View>
            <BigButton
              icon="🔑"
              label={t('online.join')}
              variant="secondary"
              disabled={code.length !== CODE_LENGTH}
              onPress={() => {
                service.joinRoom(code, me).catch(() => undefined);
              }}
              testID="join-room"
            />
          </View>
        </Animated.View>
      )}

      {!compact && (
        <BigButton
          icon="🏠"
          label={t('result.home')}
          variant="plain"
          onPress={() => {
            service.leave();
            navigation.popTo('Home');
          }}
          testID="online-home"
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', marginTop: spacing.s },
  headerIcon: { fontSize: 44, lineHeight: 56 },
  title: { ...typography.title, color: colors.primary, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.inkMuted, textAlign: 'center' },
  card: {
    gap: spacing.m,
    padding: spacing.m,
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  centered: { alignItems: 'center', paddingVertical: spacing.l },
  choices: { gap: spacing.m },
  label: { ...typography.heading, color: colors.ink, textAlign: 'center' },
  info: { ...typography.body, color: colors.ink, textAlign: 'center' },
  waitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  rule: { flex: 1, height: 2, backgroundColor: colors.backgroundDeep },
  or: { ...typography.body, color: colors.inkMuted },
  hiddenInput: {
    ...StyleSheet.absoluteFill,
    // Not 0: Android hides fully transparent views from TalkBack. The tiles show the digits.
    opacity: 0.01,
    color: 'transparent',
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    padding: spacing.m,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.danger,
    backgroundColor: '#FDECEA',
  },
  errorIcon: { fontSize: 24 },
  error: { ...typography.body, color: colors.danger, flex: 1 },
});
