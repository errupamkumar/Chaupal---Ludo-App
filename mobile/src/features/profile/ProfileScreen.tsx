import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ONLINE_AVAILABLE } from '../../core/network/endpoints';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { Avatar } from '../../core/design/Avatar';
import { BigButton } from '../../core/design/BigButton';
import { Header } from '../../core/design/Header';
import { Screen } from '../../core/design/Screen';
import { Section } from '../../core/design/Section';
import { colors, fonts, radii, sizes, spacing, typography } from '../../core/design/tokens';
import { AVATARS, MAX_NAME_LENGTH } from '../../games/core/players';
import {
  levelOf,
  levelProgress,
  profileEdited,
  xpForLevel,
  type GameId,
  type GameStats,
} from './profileSlice';
import { useMotion } from '../../core/design/motion';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

function winRate(stats: GameStats): string {
  return stats.played === 0 ? '–' : `${Math.round((100 * stats.won) / stats.played)}%`;
}

/** The player's name, look, level and offline statistics. */
export function ProfileScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const dispatch = useAppDispatch();
  const tap = useTapSound();
  const profile = useAppSelector(state => state.profile);
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [saved, setSaved] = useState(false);
  const level = levelOf(profile.xp);
  const toNext = xpForLevel(level + 1) - profile.xp;
  const dirty = name !== profile.name || avatar !== profile.avatar;

  const save = () => {
    tap('home');
    dispatch(profileEdited({ name, avatar }));
    setSaved(true);
  };

  const games: { id: GameId; icon: string }[] = [
    { id: 'ludo', icon: '🎲' },
    { id: 'snakes', icon: '🐍' },
  ];

  return (
    <Screen>
      <Header
        title={t('profile.title')}
        onBack={() => navigation.goBack()}
        backLabel={t('common.back')}
      />

      <View style={styles.hero}>
        <Avatar emoji={avatar} size={104} level={level} />
        <Text style={styles.level}>{t('home.level', { level })}</Text>
        <View style={styles.track}>
          <View
            style={[styles.fill, { width: `${Math.round(levelProgress(profile.xp) * 100)}%` }]}
          />
        </View>
        <Text style={styles.caption}>{t('profile.xpToNext', { xp: toNext })}</Text>
      </View>

      <Section title={t('profile.name')} icon="✍️">
        <TextInput
          value={name}
          onChangeText={text => {
            setName(text);
            setSaved(false);
          }}
          placeholder={t('profile.namePlaceholder')}
          placeholderTextColor={colors.inkMuted}
          maxLength={MAX_NAME_LENGTH}
          style={styles.input}
          accessibilityLabel={t('profile.name')}
          testID="profile-name"
        />
      </Section>

      <Section title={t('profile.avatar')} icon="🎭">
        <View style={styles.avatars}>
          {AVATARS.map(option => {
            const selected = option === avatar;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={option}
                onPress={() => {
                  tap();
                  setAvatar(option);
                  setSaved(false);
                }}
                style={[styles.avatarOption, selected && styles.avatarSelected]}
              >
                <Text style={styles.avatarEmoji}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      </Section>

      {dirty || saved ? (
        <Animated.View entering={motion(FadeIn)}>
          {saved && !dirty ? (
            <Text style={styles.saved}>✓ {t('profile.saved')}</Text>
          ) : (
            <BigButton
              icon="💾"
              label={t('common.save')}
              variant="leaf"
              onPress={save}
              testID="profile-save"
            />
          )}
        </Animated.View>
      ) : null}

      <Section title={t('profile.stats')} icon="📊">
        {games.map(game => {
          const stats = profile.stats[game.id];
          return (
            <View key={game.id} style={styles.statRow}>
              <Text style={styles.statGame}>
                {game.icon} {t(`profile.${game.id}`)}
              </Text>
              <View style={styles.statCells}>
                <Stat label={t('profile.played')} value={String(stats.played)} />
                <Stat label={t('profile.won')} value={String(stats.won)} />
                <Stat label={t('profile.winRate')} value={winRate(stats)} />
              </View>
            </View>
          );
        })}
        <Text style={styles.caption}>
          {t(ONLINE_AVAILABLE ? 'profile.offlineNote' : 'profile.statsNote')}
        </Text>
      </Section>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.xs },
  level: { ...typography.heading, color: colors.secondary, marginTop: spacing.s },
  track: {
    alignSelf: 'stretch',
    marginHorizontal: spacing.xl,
    height: 12,
    borderRadius: radii.round,
    backgroundColor: colors.backgroundDeep,
    overflow: 'hidden',
  },
  fill: { height: 12, borderRadius: radii.round, backgroundColor: colors.leaf },
  caption: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  input: {
    minHeight: sizes.minTouch + 4,
    paddingHorizontal: spacing.m,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.backgroundDeep,
    backgroundColor: colors.background,
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: colors.ink,
  },
  avatars: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s, justifyContent: 'center' },
  avatarOption: {
    width: 60,
    height: 60,
    borderRadius: radii.round,
    borderWidth: 3,
    borderColor: colors.backgroundDeep,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSelected: {
    borderColor: colors.marigold,
    backgroundColor: '#FFF6DC',
    transform: [{ scale: 1.08 }],
  },
  avatarEmoji: { fontSize: 30, lineHeight: 40 },
  saved: { ...typography.heading, color: colors.leaf, textAlign: 'center' },
  statRow: { gap: spacing.xs },
  statGame: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.ink },
  statCells: { flexDirection: 'row', gap: spacing.s },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.s,
    borderRadius: radii.m,
    backgroundColor: colors.background,
  },
  statValue: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 30, color: colors.primary },
  statLabel: { ...typography.caption, color: colors.inkMuted },
});
