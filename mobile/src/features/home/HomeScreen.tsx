import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { Avatar } from '../../core/design/Avatar';
import { BigButton } from '../../core/design/BigButton';
import { IconButton } from '../../core/design/IconButton';
import { ModeTile } from '../../core/design/ModeTile';
import { Screen } from '../../core/design/Screen';
import { Title } from '../../core/design/Title';
import {
  colors,
  fonts,
  radii,
  sizes,
  spacing,
  tileColors,
  typography,
} from '../../core/design/tokens';
import { LANGUAGES } from '../../core/i18n/languages';
import { isTerminal } from '../../games/ludo/engine/ludo';
import { isTerminal as isSnakesOver } from '../../games/snakes/engine/snakes';
import { levelOf, levelProgress } from '../profile/profileSlice';
import { DailyRewardSheet } from '../wallet/DailyRewardSheet';
import { useWallet } from '../wallet/useWallet';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

/** The village square: who you are, games in progress, and one big tile per way to play. */
export function HomeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const tap = useTapSound();
  const ludo = useAppSelector(state => state.ludoMatch.game);
  const snakes = useAppSelector(state => state.snakesMatch.game);
  const profile = useAppSelector(state => state.profile);
  const language = useAppSelector(state => state.settings.language);
  const canResumeLudo = ludo !== null && !isTerminal(ludo);
  const canResumeSnakes = snakes !== null && !isSnakesOver(snakes);
  const languageName = LANGUAGES.find(l => l.code === language)?.nativeName ?? '';
  const level = levelOf(profile.xp);
  const { wallet, refresh, claim } = useWallet();
  const [dailyOpen, setDailyOpen] = useState(false);
  // Coins come from the server: refresh whenever Home comes back into view.
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const go = (action: () => void) => () => {
    tap();
    action();
  };

  const tiles = [
    {
      key: 'online',
      icon: '🌐',
      title: t('home.online'),
      subtitle: t('home.onlineSub'),
      colors: tileColors.online,
      onPress: () => navigation.navigate('QuickMatch'),
    },
    {
      key: 'friends',
      icon: '🔑',
      title: t('home.friends'),
      subtitle: t('home.friendsSub'),
      colors: tileColors.friends,
      onPress: () => navigation.navigate('OnlineLobby'),
    },
    {
      key: 'computer',
      icon: '🤖',
      title: t('home.computer'),
      subtitle: t('home.computerSub'),
      colors: tileColors.computer,
      onPress: () => navigation.navigate('Setup', { game: 'ludo', mode: 'computer' }),
    },
    {
      key: 'local',
      icon: '👨‍👩‍👧',
      title: t('home.local'),
      subtitle: t('home.localSub'),
      colors: tileColors.local,
      onPress: () => navigation.navigate('Setup', { game: 'ludo', mode: 'local' }),
    },
    {
      key: 'team',
      icon: '🤝',
      title: t('home.team'),
      subtitle: t('home.teamSub'),
      colors: tileColors.team,
      badge: t('home.badgeTeam'),
      onPress: () =>
        navigation.navigate('Setup', { game: 'ludo', mode: 'computer', variant: 'team' }),
    },
    {
      key: 'snakes',
      icon: '🐍',
      title: t('home.snakes'),
      subtitle: t('home.snakesSub'),
      colors: tileColors.snakes,
      badge: t('home.badgeNew'),
      onPress: () => navigation.navigate('Setup', { game: 'snakes', mode: 'computer' }),
    },
  ];
  const rows = [tiles.slice(0, 2), tiles.slice(2, 4), tiles.slice(4, 6)];

  return (
    <Screen toran>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('home.profile')}: ${profile.name || t('ludo.you')}, ${t(
            'home.level',
            { level },
          )}`}
          onPress={go(() => navigation.navigate('Profile'))}
          style={({ pressed }) => [styles.me, pressed && styles.pressed]}
          testID="open-profile"
        >
          <Avatar emoji={profile.avatar} size={52} level={level} />
          <View style={styles.meTexts}>
            <Text style={styles.meName} numberOfLines={1}>
              {profile.name || t('ludo.you')}
            </Text>
            <View style={styles.xpTrack}>
              <View
                style={[
                  styles.xpFill,
                  { width: `${Math.round(levelProgress(profile.xp) * 100)}%` },
                ]}
              />
            </View>
          </View>
        </Pressable>
        <IconButton
          icon="⚙️"
          label={t('home.settings')}
          onPress={go(() => navigation.navigate('Settings'))}
          testID="open-settings"
        />
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('home.daily')}${
            wallet ? `, ${t('wallet.coins', { coins: wallet.coins })}` : ''
          }`}
          onPress={go(() => setDailyOpen(true))}
          style={({ pressed }) => [styles.coins, pressed && styles.pressed]}
          testID="open-daily"
        >
          <Text style={styles.coinIcon}>🪙</Text>
          <Text style={styles.coinText}>{wallet ? wallet.coins.toLocaleString('en-IN') : '–'}</Text>
          <Text style={styles.giftIcon}>🎁</Text>
          {wallet && !wallet.dailyClaimed ? <View style={styles.dot} /> : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.leaderboard')}
          onPress={go(() => navigation.navigate('Leaderboard'))}
          style={({ pressed }) => [styles.coins, pressed && styles.pressed]}
          testID="open-leaderboard"
        >
          <Text style={styles.coinIcon}>🏆</Text>
          <Text style={styles.coinText}>{t('home.leaderboard')}</Text>
        </Pressable>
      </View>
      <DailyRewardSheet
        visible={dailyOpen}
        wallet={wallet}
        onClaim={claim}
        onClose={() => setDailyOpen(false)}
      />

      <Title text={t('appName')} subtitle={t('home.question')} />

      {canResumeLudo && (
        <BigButton
          icon="▶️"
          label={t('home.resume')}
          subtitle={t('home.resumeSub')}
          variant="marigold"
          onPress={go(() => navigation.navigate('LudoGame'))}
          testID="resume"
        />
      )}
      {canResumeSnakes && (
        <BigButton
          icon="🐍"
          label={t('home.resumeSnakes')}
          subtitle={t('home.resumeSub')}
          variant="marigold"
          onPress={go(() => navigation.navigate('SnakesGame'))}
          testID="resume-snakes"
        />
      )}

      <View style={styles.grid}>
        {rows.map((row, r) => (
          <Animated.View
            key={r}
            entering={FadeInDown.delay(80 + r * 90)
              .springify()
              .damping(14)}
            style={styles.row}
          >
            {row.map(tile => (
              <ModeTile
                key={tile.key}
                icon={tile.icon}
                title={tile.title}
                subtitle={tile.subtitle}
                face={tile.colors.face}
                edge={tile.colors.edge}
                badge={tile.badge}
                onPress={go(tile.onPress)}
                testID={`mode-${tile.key}`}
              />
            ))}
          </Animated.View>
        ))}
      </View>

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.changeLanguage')}
          onPress={go(() => navigation.navigate('Language'))}
          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          testID="change-language"
        >
          <Text style={styles.chipIcon}>🗣️</Text>
          <Text style={styles.chipText}>
            {t('home.changeLanguage')}: {languageName}
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  me: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    minHeight: sizes.minTouch,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.s,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  meTexts: { flex: 1, gap: 4 },
  meName: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.ink },
  xpTrack: {
    height: 8,
    borderRadius: radii.round,
    backgroundColor: colors.backgroundDeep,
    overflow: 'hidden',
  },
  xpFill: { height: 8, borderRadius: radii.round, backgroundColor: colors.leaf },
  pressed: { opacity: 0.85 },
  actions: { flexDirection: 'row', gap: spacing.s },
  coins: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: sizes.minTouch,
    paddingHorizontal: spacing.m,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.marigoldDark,
    backgroundColor: '#FFF6DC',
  },
  coinIcon: { fontSize: 20, lineHeight: 26 },
  coinText: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 22, color: colors.ink },
  giftIcon: { fontSize: 18, lineHeight: 24, marginLeft: spacing.xs },
  dot: {
    position: 'absolute',
    top: 6,
    right: 10,
    width: 12,
    height: 12,
    borderRadius: radii.round,
    backgroundColor: colors.danger,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  grid: { gap: spacing.s },
  row: { flexDirection: 'row', gap: spacing.m },
  footer: { alignItems: 'center', marginTop: spacing.s },
  chip: {
    minHeight: sizes.minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingHorizontal: spacing.m,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipIcon: { fontSize: 20 },
  chipText: { ...typography.body, color: colors.ink },
});
