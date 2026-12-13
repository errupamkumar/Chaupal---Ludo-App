import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ONLINE_AVAILABLE } from '../../core/network/endpoints';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { Avatar } from '../../core/design/Avatar';
import { Header } from '../../core/design/Header';
import { Screen } from '../../core/design/Screen';
import { colors, fonts, radii, sizes, spacing, typography } from '../../core/design/tokens';
import { AVATARS, MAX_NAME_LENGTH } from '../../games/core/players';
import {
  levelOf,
  levelProgress,
  profileEdited,
  xpForLevel,
  type GameStats,
} from './profileSlice';
import { useMotion } from '../../core/design/motion';
import { winsToNextLevel } from '../home/homeState';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

/** How long after the last key press the name is saved by itself. */
export const NAME_SAVE_MS = 600;

function winRate(stats: GameStats): string {
  return stats.played === 0 ? '–' : `${Math.round((100 * stats.won) / stats.played)}%`;
}

/**
 * The player's name, face, level and games on this phone (redesign step 14). There is no Save
 * button: a new face is kept at once and the name 600 ms after the last key press (and when
 * leaving the screen), with a small "✓ Saved" to show it.
 */
export function ProfileScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const dispatch = useAppDispatch();
  const tap = useTapSound();
  const profile = useAppSelector(state => state.profile);
  const [name, setName] = useState(profile.name);
  const [saved, setSaved] = useState(false);
  const level = levelOf(profile.xp);
  const start = xpForLevel(level);
  const span = xpForLevel(level + 1) - start;
  const wins = winsToNextLevel(profile.xp);

  // The name waiting to be saved, so leaving the screen early still keeps it.
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; save: () => void } | null>(null);
  const flush = () => {
    if (pending.current) {
      clearTimeout(pending.current.timer);
      pending.current.save();
      pending.current = null;
    }
  };
  useEffect(() => flush, []);

  const commit = (nextName: string, nextAvatar: string) => {
    dispatch(profileEdited({ name: nextName, avatar: nextAvatar }));
    setSaved(true);
  };

  const typeName = (text: string) => {
    setName(text);
    setSaved(false);
    if (pending.current) {
      clearTimeout(pending.current.timer);
    }
    const save = () => commit(text, profile.avatar);
    pending.current = {
      save,
      timer: setTimeout(() => {
        pending.current = null;
        save();
      }, NAME_SAVE_MS),
    };
  };

  const pickFace = (face: string) => {
    tap();
    if (pending.current) {
      clearTimeout(pending.current.timer);
      pending.current = null;
    }
    commit(name, face);
  };

  const total: GameStats = {
    played: profile.stats.ludo.played + profile.stats.snakes.played,
    won: profile.stats.ludo.won + profile.stats.snakes.won,
  };

  return (
    <Screen>
      <Header
        title={t('profile.title')}
        onBack={() => navigation.goBack()}
        backLabel={t('common.back')}
        right={
          saved ? (
            <Animated.View
              entering={motion(FadeIn)}
              style={styles.savedPill}
              testID="profile-saved"
            >
              <Text style={styles.savedText} accessibilityLiveRegion="polite">
                ✓ {t('profile.saved')}
              </Text>
            </Animated.View>
          ) : null
        }
      />

      <View
        style={styles.hero}
        accessible
        accessibilityLabel={`${t('home.level', { level })}, ${t(
          wins === 1 ? 'home.winToLevel' : 'home.winsToLevel',
          { count: wins, level: level + 1 },
        )}`}
      >
        <Avatar emoji={profile.avatar} size={112} level={level} />
        <Text style={styles.level}>{t('home.level', { level })}</Text>
        <View style={styles.track}>
          <View
            style={[styles.fill, { width: `${Math.round(levelProgress(profile.xp) * 100)}%` }]}
          />
        </View>
        <Text style={styles.caption}>
          {profile.xp - start} / {span} ⭐ ·{' '}
          {t(wins === 1 ? 'home.winToLevel' : 'home.winsToLevel', {
            count: wins,
            level: level + 1,
          })}
        </Text>
      </View>

      <View style={styles.group}>
        <Text style={styles.label}>{t('profile.name')}</Text>
        <View style={styles.inputBox}>
          <TextInput
            value={name}
            onChangeText={typeName}
            onBlur={flush}
            placeholder={t('profile.namePlaceholder')}
            placeholderTextColor={colors.inkMuted}
            maxLength={MAX_NAME_LENGTH}
            style={styles.input}
            accessibilityLabel={t('profile.name')}
            testID="profile-name"
          />
          <Text style={styles.pencil} importantForAccessibility="no">
            ✏️
          </Text>
        </View>
      </View>

      <View style={styles.group}>
        <Text style={styles.label}>{t('profile.avatar')}</Text>
        <View style={styles.avatars} accessibilityRole="radiogroup">
          {AVATARS.map(option => {
            const selected = option === profile.avatar;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={option}
                onPress={() => pickFace(option)}
                style={({ pressed }) => [
                  styles.avatarOption,
                  selected && styles.avatarSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.avatarEmoji}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.stats} accessibilityLabel={t('profile.stats')} testID="profile-stats">
        <Stat icon="🎲" label={t('profile.played')} value={String(total.played)} />
        <Stat icon="🏆" label={t('profile.won')} value={String(total.won)} />
        <Stat icon="⭐" label={t('profile.winRate')} value={winRate(total)} />
      </View>
      <Text style={styles.caption}>
        {t(ONLINE_AVAILABLE ? 'profile.offlineNote' : 'profile.statsNote')}
      </Text>
    </Screen>
  );
}

function Stat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.statValue} numberOfLines={1}>
        {icon} {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.xs },
  level: { ...typography.heading, color: colors.ink, marginTop: spacing.s },
  track: {
    alignSelf: 'stretch',
    marginHorizontal: spacing.xl,
    height: 14,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.marigold },
  caption: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  group: { gap: spacing.s },
  label: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.inkMuted },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: sizes.minTouch + 12,
    paddingHorizontal: spacing.m,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minHeight: sizes.minTouch,
    fontFamily: fonts.semibold,
    fontSize: 20,
    color: colors.ink,
  },
  pencil: { fontSize: 22 },
  savedPill: {
    paddingHorizontal: spacing.s + 4,
    paddingVertical: spacing.xs,
    borderRadius: radii.round,
    backgroundColor: colors.leaf,
  },
  savedText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.inkOnDark },
  avatars: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.m,
    justifyContent: 'space-evenly',
  },
  avatarOption: {
    width: 64,
    height: 64,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSelected: { borderWidth: 4, backgroundColor: colors.marigold },
  avatarEmoji: { fontSize: 32, lineHeight: 42 },
  pressed: { opacity: 0.8 },
  stats: { flexDirection: 'row', gap: spacing.s },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.s,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  statValue: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 30, color: colors.ink },
  statLabel: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
});
