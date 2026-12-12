import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { Avatar } from '../../core/design/Avatar';
import { BigButton } from '../../core/design/BigButton';
import { IconButton } from '../../core/design/IconButton';
import { ModeTile } from '../../core/design/ModeTile';
import { CONTENT_MAX_WIDTH } from '../../core/design/Screen';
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
import { ONLINE_AVAILABLE } from '../../core/network/endpoints';
import { isTerminal } from '../../games/ludo/engine/ludo';
import { isTerminal as isSnakesOver } from '../../games/snakes/engine/snakes';
import { levelOf, levelProgress } from '../profile/profileSlice';
import { DailyRewardSheet } from '../wallet/DailyRewardSheet';
import { useWallet } from '../wallet/useWallet';
import { HomeHero } from './HomeHero';
import { SKY } from './sky';
import { isWelcomePending, markWelcomed } from './welcome';
import { WelcomeOverlay } from './WelcomeOverlay';
import { useMotion } from '../../core/design/motion';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

interface HomeTile {
  readonly key: string;
  readonly icon: string;
  readonly title: string;
  readonly subtitle: string;
  readonly face: string;
  readonly edge: string;
  readonly ink?: string;
  readonly badge?: string;
  readonly badgeSide?: 'left' | 'right';
  readonly onPress: () => void;
}

/** Space between the square tiles, like the track between the homes of a Ludo board. */
const GRID_GAP = 14;
const MAX_TILE = 220;

/**
 * The village square at dusk: a cinematic sky with the player's profile and the Chaupal name, then
 * the four ways to play laid out like the four homes of a Ludo board (red, green, blue, yellow)
 * around a coloured centre. A welcome greets the player once each time the app opens.
 */
export function HomeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const tap = useTapSound();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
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
  const [welcomeOpen, setWelcomeOpen] = useState(isWelcomePending);
  // Light status-bar icons over Home's night sky; the other screens are on parchment. Set directly
  // rather than with a <StatusBar> element, whose deferred updates outlive the screen.
  useFocusEffect(
    useCallback(() => {
      StatusBar.setBarStyle('light-content', true);
      return () => StatusBar.setBarStyle('dark-content', true);
    }, []),
  );
  // Coins come from the server: refresh whenever Home comes back into view (online builds only).
  useFocusEffect(
    useCallback(() => {
      if (ONLINE_AVAILABLE) {
        refresh();
      }
    }, [refresh]),
  );
  const newPlayer = profile.stats.ludo.played + profile.stats.snakes.played === 0;
  const name = profile.name.trim();
  const closeWelcome = useCallback(() => {
    markWelcomed();
    setWelcomeOpen(false);
  }, []);

  const inner = Math.min(width - insets.left - insets.right, CONTENT_MAX_WIDTH) - spacing.m * 2;
  const tileSize = Math.min(MAX_TILE, Math.floor((inner - GRID_GAP) / 2));

  const go = (action: () => void) => () => {
    tap();
    action();
  };

  const onlineTiles: HomeTile[] = [
    {
      key: 'online',
      icon: '🌐',
      title: t('home.online'),
      subtitle: t('home.onlineSub'),
      ...tileColors.online,
      onPress: () => navigation.navigate('QuickMatch'),
    },
    {
      key: 'friends',
      icon: '🔑',
      title: t('home.friends'),
      subtitle: t('home.friendsSub'),
      ...tileColors.friends,
      onPress: () => navigation.navigate('OnlineLobby'),
    },
  ];
  // The four homes of the board, in board order: red and green on top, blue and yellow below.
  const boardTiles: HomeTile[] = [
    {
      key: 'computer',
      icon: '🤖',
      title: t('home.computer'),
      subtitle: t('home.computerSub'),
      face: colors.seat.red,
      edge: colors.seatDark.red,
      onPress: () => navigation.navigate('Setup', { game: 'ludo', mode: 'computer' }),
    },
    {
      key: 'local',
      icon: '👨‍👩‍👧',
      title: t('home.local'),
      subtitle: t('home.localSub'),
      face: colors.seat.green,
      edge: colors.seatDark.green,
      onPress: () => navigation.navigate('Setup', { game: 'ludo', mode: 'local' }),
    },
    {
      key: 'team',
      icon: '🤝',
      title: t('home.team'),
      subtitle: t('home.teamSub'),
      face: colors.seat.blue,
      edge: colors.seatDark.blue,
      badge: t('home.badgeTeam'),
      badgeSide: 'left',
      onPress: () =>
        navigation.navigate('Setup', { game: 'ludo', mode: 'computer', variant: 'team' }),
    },
    {
      key: 'snakes',
      icon: '🐍',
      title: t('home.snakes'),
      subtitle: t('home.snakesSub'),
      face: colors.seat.yellow,
      edge: colors.seatDark.yellow,
      ink: colors.ink,
      badge: t('home.badgeNew'),
      onPress: () => navigation.navigate('Setup', { game: 'snakes', mode: 'computer' }),
    },
  ];
  const rows = [boardTiles.slice(0, 2), boardTiles.slice(2, 4)];
  const openRules = go(() => navigation.navigate('HowToPlay', {}));

  const renderTile = (tile: HomeTile) => (
    <ModeTile
      key={tile.key}
      size={tileSize}
      icon={tile.icon}
      title={tile.title}
      subtitle={tile.subtitle}
      face={tile.face}
      edge={tile.edge}
      ink={tile.ink}
      badge={tile.badge}
      badgeSide={tile.badgeSide}
      onPress={go(tile.onPress)}
      testID={`mode-${tile.key}`}
    />
  );

  return (
    <View style={styles.root}>
      <View style={[styles.statusSky, { height: insets.top }]} />
      <ScrollView
        contentContainerStyle={{
          paddingBottom: insets.bottom + spacing.l,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        showsVerticalScrollIndicator={false}
      >
        <HomeHero>
          <View style={[styles.topBar, styles.column]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('home.profile')}: ${name || t('ludo.you')}, ${t(
                'home.level',
                { level },
              )}`}
              onPress={go(() => navigation.navigate('Profile'))}
              style={({ pressed }) => [styles.me, pressed && styles.pressed]}
              testID="open-profile"
            >
              <Avatar emoji={profile.avatar} size={48} level={level} />
              <View style={styles.meTexts}>
                <Text style={styles.meName} numberOfLines={1}>
                  {name || t('ludo.you')}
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
          <Animated.View
            entering={motion(FadeInDown.delay(150).duration(700))}
            style={styles.wordmark}
            accessibilityRole="header"
          >
            <Text style={styles.appName}>{t('appName')}</Text>
            <View style={styles.underline} />
          </Animated.View>
        </HomeHero>

        <View style={[styles.body, styles.column]}>
          <Animated.View entering={motion(FadeIn.delay(300).duration(500))}>
            <Text style={styles.question}>{t('home.question')}</Text>
          </Animated.View>

          {newPlayer && !canResumeLudo && !canResumeSnakes ? (
            <BigButton
              icon="📖"
              label={t('home.learn')}
              subtitle={t('home.learnSub')}
              variant="secondary"
              onPress={openRules}
              testID="learn"
            />
          ) : null}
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

          {ONLINE_AVAILABLE ? (
            <>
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
                  <Text style={styles.coinIcon}>💰</Text>
                  <Text style={styles.coinText}>
                    {wallet ? wallet.coins.toLocaleString('en-IN') : '–'}
                  </Text>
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
              <View style={styles.row}>{onlineTiles.map(renderTile)}</View>
            </>
          ) : null}

          <View style={styles.board}>
            {rows.map((row, r) => (
              <Animated.View
                key={r}
                entering={motion(
                  FadeInDown.delay(200 + r * 110)
                    .springify()
                    .damping(15),
                )}
                style={styles.row}
              >
                {row.map(renderTile)}
              </Animated.View>
            ))}
            <Medallion size={Math.round(tileSize * 0.36)} />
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
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('home.howToPlay')}
              onPress={openRules}
              style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              testID="how-to-play"
            >
              <Text style={styles.chipIcon}>📖</Text>
              <Text style={styles.chipText}>{t('home.howToPlay')}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {welcomeOpen ? (
        <WelcomeOverlay
          hello={name ? t('welcome.hello', { name }) : t('welcome.helloNoName')}
          line={newPlayer ? t('welcome.first') : t('welcome.back')}
          invite={t('welcome.invite')}
          skipLabel={t('welcome.skip')}
          onDone={closeWelcome}
        />
      ) : null}
    </View>
  );
}

/**
 * The centre of the board where the four homes meet: four coloured quarters around a white disc.
 * It turns into place once when Home opens (still under reduced motion). Taps pass through to the
 * tiles beneath its edge.
 */
function Medallion({ size }: { size: number }) {
  const reduced = useReducedMotion();
  const arrive = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) {
      arrive.value = withDelay(420, withSpring(1, { damping: 11, stiffness: 80 }));
    }
  }, [reduced, arrive]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, arrive.value * 2),
    transform: [{ rotate: `${(1 - arrive.value) * -200}deg` }, { scale: 0.3 + 0.7 * arrive.value }],
  }));
  const half = size / 2;
  const disc = Math.round(size * 0.46);
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={[
        styles.medallionSpot,
        { width: size, height: size, marginLeft: -half, marginTop: -half },
      ]}
    >
      <Animated.View
        style={[styles.medallion, { width: size, height: size, borderRadius: half }, style]}
      >
        <View
          style={[styles.quarter, { width: half, height: half, backgroundColor: colors.seat.red }]}
        />
        <View
          style={[
            styles.quarter,
            { width: half, height: half, left: half, backgroundColor: colors.seat.green },
          ]}
        />
        <View
          style={[
            styles.quarter,
            { width: half, height: half, top: half, backgroundColor: colors.seat.blue },
          ]}
        />
        <View
          style={[
            styles.quarter,
            {
              width: half,
              height: half,
              top: half,
              left: half,
              backgroundColor: colors.seat.yellow,
            },
          ]}
        />
        <View style={[styles.disc, { width: disc, height: disc, borderRadius: disc / 2 }]}>
          <View style={styles.star} />
        </View>
      </Animated.View>
    </View>
  );
}

const PARCHMENT = colors.background;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  statusSky: { backgroundColor: SKY.top },
  column: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginTop: spacing.xs },
  me: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    minHeight: sizes.minTouch,
    paddingVertical: spacing.xs,
    paddingLeft: spacing.xs,
    paddingRight: spacing.m,
    borderRadius: radii.round,
    borderWidth: 1.5,
    borderColor: 'rgba(255,244,222,0.4)',
    backgroundColor: 'rgba(255,244,222,0.12)',
  },
  meTexts: { flex: 1, gap: 4 },
  meName: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: PARCHMENT },
  xpTrack: {
    height: 7,
    borderRadius: radii.round,
    backgroundColor: 'rgba(255,244,222,0.22)',
    overflow: 'hidden',
  },
  xpFill: { height: 7, borderRadius: radii.round, backgroundColor: colors.marigold },
  pressed: { opacity: 0.85 },
  wordmark: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  appName: {
    ...typography.display,
    fontSize: 48,
    lineHeight: 66,
    color: PARCHMENT,
    textAlign: 'center',
    textShadowColor: 'rgba(30,37,96,0.6)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  underline: {
    width: 88,
    height: 5,
    borderRadius: radii.round,
    backgroundColor: colors.marigold,
    marginTop: -spacing.s,
  },
  body: { paddingHorizontal: spacing.m, gap: spacing.m },
  question: { ...typography.heading, color: colors.ink, textAlign: 'center' },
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
  board: { alignSelf: 'center', gap: GRID_GAP },
  row: { flexDirection: 'row', justifyContent: 'center', gap: GRID_GAP },
  medallionSpot: { position: 'absolute', left: '50%', top: '50%' },
  medallion: {
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    elevation: 6,
  },
  quarter: { position: 'absolute', top: 0, left: 0 },
  disc: {
    backgroundColor: colors.surface,
    borderWidth: 2.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.marigold,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.s,
    marginTop: spacing.xs,
  },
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
