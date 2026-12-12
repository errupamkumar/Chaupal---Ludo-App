import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { Avatar } from '../../core/design/Avatar';
import { BigButton } from '../../core/design/BigButton';
import { ChoiceChips, type Choice } from '../../core/design/ChoiceChips';
import { Header } from '../../core/design/Header';
import { Screen } from '../../core/design/Screen';
import { Section } from '../../core/design/Section';
import { colors, radii, spacing, typography } from '../../core/design/tokens';
import type { LudoVariant } from '../../games/ludo/match/presets';
import { quickMatchCapacity, quickMatchPreset, type OnlineChoice } from './onlinePresets';
import type { OnlineGameId } from './onlineSlice';
import { useOnlineService } from './OnlineServiceContext';
import { useMotion } from '../../core/design/motion';

type Props = NativeStackScreenProps<RootStackParamList, 'QuickMatch'>;

const KNOWN_ERRORS = ['OFFLINE', 'ROOM_NOT_FOUND', 'ROOM_FULL'];

/** A seat that is still empty pulses gently while we look for players. */
function EmptySeat() {
  const pulse = useSharedValue(0.4);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 800 }), -1, true);
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View style={[styles.emptySeat, style]}>
      <Text style={styles.emptySeatText}>?</Text>
    </Animated.View>
  );
}

/** FR-07 matchmaking: play online with real people; computers (disclosed) fill empty seats. */
export function QuickMatchScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const tap = useTapSound();
  const service = useOnlineService();
  const online = useAppSelector(state => state.online);
  const profile = useAppSelector(state => state.profile);
  const [game, setGame] = useState<OnlineGameId>('ludo');
  const [variant, setVariant] = useState<LudoVariant>('classic');
  const [players, setPlayers] = useState(2);
  const queuedAt = useRef<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const choice: OnlineChoice = { game, variant, players };
  const searching = online.phase === 'queued' && online.error === null;

  useEffect(() => {
    if (online.phase === 'playing') {
      navigation.replace('OnlineGame');
    }
  }, [online.phase, navigation]);

  useEffect(() => {
    if (!searching) {
      queuedAt.current = null;
      return undefined;
    }
    queuedAt.current ??= Date.now();
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [searching]);

  const find = () => {
    tap('turn');
    service
      .quickMatch(quickMatchPreset(choice), { name: profile.name, avatar: profile.avatar })
      .catch(() => undefined);
  };
  const cancel = () => {
    tap();
    service.leave();
  };

  const capacity = online.queue?.capacity ?? quickMatchCapacity(choice);
  const waiting = Math.max(1, online.queue?.waiting ?? 1);
  const fillIn = online.queue?.botFillSeconds ?? 15;
  const elapsed = queuedAt.current === null ? 0 : Math.floor((now - queuedAt.current) / 1000);
  const secondsLeft = Math.max(0, fillIn - elapsed);
  const errorKey = online.error
    ? KNOWN_ERRORS.includes(online.error)
      ? `online.errors.${online.error}`
      : 'online.errors.generic'
    : null;

  const gameChoices: Choice<OnlineGameId>[] = [
    { value: 'ludo', label: t('quick.ludo'), icon: '🎲' },
    { value: 'snakes', label: t('quick.snakes'), icon: '🐍' },
  ];
  const variantChoices: Choice<LudoVariant>[] = [
    {
      value: 'classic',
      label: t('setup.variants.classic'),
      hint: t('setup.variants.classicHint'),
      icon: '🎲',
    },
    {
      value: 'quick',
      label: t('setup.variants.quick'),
      hint: t('setup.variants.quickHint'),
      icon: '⚡',
    },
    {
      value: 'team',
      label: t('setup.variants.team'),
      hint: t('setup.variants.teamHint'),
      icon: '🤝',
    },
  ];
  const playerChoices: Choice<number>[] = [
    { value: 2, label: '2', icon: '👥' },
    { value: 4, label: '4', icon: '👨‍👩‍👧‍👦' },
  ];

  return (
    <Screen>
      <Header
        title={t('quick.title')}
        onBack={() => {
          service.leave();
          navigation.goBack();
        }}
        backLabel={t('common.back')}
      />

      {errorKey && (
        <Animated.View entering={motion(ZoomIn)} style={styles.errorCard}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.error} accessibilityRole="alert">
            {t(errorKey)}
          </Text>
        </Animated.View>
      )}

      {searching ? (
        <Animated.View entering={motion(FadeIn)} style={styles.searchCard}>
          <Text style={styles.searchTitle} accessibilityRole="header">
            {t('quick.finding')}
          </Text>
          <View style={styles.seats}>
            {Array.from({ length: capacity }, (_, i) =>
              i === 0 ? (
                <Avatar key={i} emoji={profile.avatar} size={64} />
              ) : i < waiting ? (
                <Animated.View key={i} entering={motion(ZoomIn)}>
                  <Avatar emoji="🙂" size={64} ring={colors.leaf} />
                </Animated.View>
              ) : (
                <EmptySeat key={i} />
              ),
            )}
          </View>
          <Text style={styles.info}>{t('quick.waiting', { waiting, capacity })}</Text>
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            🤖{' '}
            {secondsLeft > 0 ? t('quick.botsSoon', { seconds: secondsLeft }) : t('quick.botsNow')}
          </Text>
          <BigButton
            icon="✖️"
            label={t('quick.cancel')}
            variant="plain"
            onPress={cancel}
            testID="cancel-queue"
          />
        </Animated.View>
      ) : (
        <>
          <Section title={t('quick.game')} icon="🎮">
            <ChoiceChips
              choices={gameChoices}
              value={game}
              onChange={value => {
                tap();
                setGame(value);
              }}
              testID="quick-game"
            />
          </Section>
          {game === 'ludo' && (
            <Section title={t('setup.gameType')} icon="🎲">
              <ChoiceChips
                choices={variantChoices}
                value={variant}
                onChange={value => {
                  tap();
                  setVariant(value);
                }}
                accent={colors.secondary}
                testID="quick-variant"
              />
            </Section>
          )}
          {!(game === 'ludo' && variant === 'team') && (
            <Section title={t('setup.players')} icon="👥">
              <ChoiceChips
                choices={playerChoices}
                value={players}
                onChange={value => {
                  tap();
                  setPlayers(value);
                }}
                accent={colors.leaf}
                testID="quick-players"
              />
            </Section>
          )}
          <Text style={styles.hint}>{t('quick.note')}</Text>
          <BigButton
            icon="🌐"
            label={t('quick.find')}
            variant="secondary"
            onPress={find}
            testID="find-players"
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchCard: {
    gap: spacing.m,
    padding: spacing.l,
    alignItems: 'center',
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchTitle: { ...typography.title, fontSize: 24, lineHeight: 34, color: colors.secondary },
  seats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.m },
  emptySeat: {
    width: 64,
    height: 64,
    borderRadius: radii.round,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: colors.inkMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySeatText: { ...typography.title, color: colors.inkMuted },
  info: { ...typography.body, color: colors.ink, textAlign: 'center' },
  hint: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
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
