import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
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
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { Avatar } from '../../core/design/Avatar';
import { BigButton } from '../../core/design/BigButton';
import { IconButton } from '../../core/design/IconButton';
import { ModeTile } from '../../core/design/ModeTile';
import { useMotion } from '../../core/design/motion';
import { CONTENT_MAX_WIDTH } from '../../core/design/Screen';
import { Toast } from '../../core/design/Toast';
import { colors, fonts, radii, sizes, spacing, tileColors } from '../../core/design/tokens';
import { WifiOff } from '../../core/design/WifiOff';
import { ONLINE_AVAILABLE } from '../../core/network/endpoints';
import { useSpeech } from '../../core/voice/useVoice';
import type { PlayMode } from '../../games/core/players';
import { isTerminal } from '../../games/ludo/engine/ludo';
import { isTerminal as isSnakesOver } from '../../games/snakes/engine/snakes';
import { levelOf, levelProgress } from '../profile/profileSlice';
import type { LastSetup } from '../setup/lastSetup';
import { launchMatch } from '../setup/launchMatch';
import { DailyRewardSheet } from '../wallet/DailyRewardSheet';
import { useWallet } from '../wallet/useWallet';
import { HomeHero } from './HomeHero';
import { heroHeight, heroLayout } from './heroLayout';
import { homeButton, winsToNextLevel } from './homeState';
import { SKY } from './sky';
import { isWelcomePending, markWelcomed } from './welcome';
import { WelcomeOverlay } from './WelcomeOverlay';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

const GAP = 10;

/** A small ladder for the Snakes & Ladders tile (the ladder emoji is missing on Android 8). */
function Ladder() {
  return (
    <View style={styles.ladder}>
      <View style={[styles.rail, styles.railLeft]} />
      <View style={[styles.rail, styles.railRight]} />
      {[5, 14, 23].map(top => (
        <View key={top} style={[styles.rung, { top }]} />
      ))}
    </View>
  );
}

/**
 * Home (redesign round 2): the evening-sky hero with the emblem, then one wide button chosen from
 * saved data (learn / continue / play again), the four offline ways to play under a "No internet
 * needed" sign, online as a locked "coming soon" row, and the language and how-to-play chips.
 * A welcome greets a returning player once each time the app opens.
 */
export function HomeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const tap = useTapSound();
  const speak = useSpeech();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const ludo = useAppSelector(state => state.ludoMatch);
  const snakes = useAppSelector(state => state.snakesMatch);
  const profile = useAppSelector(state => state.profile);
  const canResumeLudo = ludo.game !== null && !isTerminal(ludo.game);
  const canResumeSnakes = snakes.game !== null && !isSnakesOver(snakes.game);
  const played = profile.stats.ludo.played + profile.stats.snakes.played;
  const state = homeButton({ unfinished: canResumeLudo || canResumeSnakes, played });
  const level = levelOf(profile.xp);
  const wins = winsToNextLevel(profile.xp);
  const { wallet, refresh, claim } = useWallet();
  const [dailyOpen, setDailyOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(isWelcomePending);
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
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
  const newPlayer = played === 0;
  const name = profile.name.trim();
  const closeWelcome = useCallback(() => {
    markWelcomed();
    setWelcomeOpen(false);
  }, []);

  const width = Math.min(window.width - insets.left - insets.right, CONTENT_MAX_WIDTH);
  const hero = heroHeight(window.height - insets.top);
  const layout = heroLayout(width, hero);

  const go = (action: () => void) => () => {
    tap();
    action();
  };

  const gameName = (game: 'ludo' | 'snakes') => t(game === 'ludo' ? 'home.ludo' : 'home.snakes');
  const modeName = (mode: PlayMode, team: boolean) =>
    team ? t('home.team') : t(mode === 'computer' ? 'setup.modes.computer' : 'home.family');
  const againLine = (last: LastSetup) => {
    const mode = modeName(last.mode, last.game === 'ludo' && last.variant === 'team');
    const detail =
      last.game === 'snakes'
        ? t(`setup.boards.${last.board}`)
        : last.mode === 'computer'
        ? t(`setup.levels.${last.difficulty}`)
        : t('setup.peopleN', { number: last.players });
    return t('home.againLine', { game: gameName(last.game), mode, detail });
  };

  const playAgain = go(() => {
    const last = profile.lastSetup;
    if (!last) {
      navigation.navigate('Setup', { game: 'ludo', mode: 'computer' });
      return;
    }
    const screen = launchMatch(dispatch, last, {
      me: { name: profile.name, avatar: profile.avatar },
      friendNames: profile.friendNames,
    });
    navigation.navigate(screen);
  });
  const openRules = go(() => navigation.navigate('HowToPlay', {}));
  const onlineSoon = go(() => {
    const message = t('home.onlineToast');
    setToast(message);
    speak(message);
  });

  const onlineTiles = [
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

  const bar = (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('home.profile')}: ${name || t('ludo.you')}, ${t('home.level', {
          level,
        })}`}
        onPress={go(() => navigation.navigate('Profile'))}
        style={({ pressed }) => [
          styles.pill,
          { maxWidth: layout.pillMax },
          pressed && styles.pressed,
        ]}
        testID="open-profile"
      >
        <Avatar emoji={profile.avatar} size={40} level={level} />
        <View style={styles.pillTexts}>
          <Text style={styles.pillName} numberOfLines={1}>
            {name || t('ludo.you')}
          </Text>
          <View style={styles.pillRow}>
            <View style={styles.xpTrack}>
              <View
                style={[
                  styles.xpFill,
                  { width: `${Math.round(levelProgress(profile.xp) * 100)}%` },
                ]}
              />
            </View>
            <Text style={styles.pillSmall} numberOfLines={2}>
              {t(wins === 1 ? 'home.winToLevel' : 'home.winsToLevel', {
                count: wins,
                level: level + 1,
              })}
            </Text>
          </View>
        </View>
      </Pressable>
      <IconButton
        icon="⚙️"
        label={t('home.settings')}
        onPress={go(() => navigation.navigate('Settings'))}
        testID="open-settings"
        size={sizes.minTouch}
        tone="sky"
      />
    </>
  );

  return (
    <View style={styles.root}>
      <View style={[styles.statusSky, { height: insets.top }]} />
      <ScrollView
        contentContainerStyle={{
          paddingBottom: insets.bottom + spacing.m,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.column, { width }]}>
          <HomeHero
            width={width}
            height={hero}
            bar={bar}
            emblemSub={t('home.emblemSub')}
            emblemLabel={t('appName')}
          />
        </View>

        <View style={[styles.body, styles.column]}>
          <Animated.View entering={motion(FadeIn.delay(150).duration(400))}>
            <Text style={styles.question} accessibilityRole="header">
              {t('home.question')}
            </Text>
          </Animated.View>

          {state === 'learn' ? (
            <BigButton
              icon="🎓"
              label={t('home.learn')}
              subtitle={t('home.learnSub')}
              variant="secondary"
              onPress={openRules}
              testID="learn"
            />
          ) : null}
          {state === 'continue' && canResumeLudo ? (
            <BigButton
              icon="▶️"
              label={t('home.resume')}
              subtitle={t('home.savedLine', {
                game: gameName('ludo'),
                mode: modeName(ludo.mode, ludo.game?.config.teams ?? false),
              })}
              variant="marigold"
              onPress={go(() => navigation.navigate('LudoGame'))}
              testID="resume"
            />
          ) : null}
          {state === 'continue' && canResumeSnakes ? (
            <BigButton
              icon="▶️"
              label={t('home.resume')}
              subtitle={t('home.savedLine', {
                game: gameName('snakes'),
                mode: modeName(snakes.mode, false),
              })}
              variant="marigold"
              onPress={go(() => navigation.navigate('SnakesGame'))}
              testID="resume-snakes"
            />
          ) : null}
          {state === 'playAgain' ? (
            <BigButton
              icon="🔁"
              label={t('home.playAgain')}
              subtitle={profile.lastSetup ? againLine(profile.lastSetup) : t('home.playAgainSub')}
              variant="marigold"
              onPress={playAgain}
              testID="play-again-home"
            />
          ) : null}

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
                  <Text style={styles.coinIcon}>🎁</Text>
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
              <View style={styles.row}>
                {onlineTiles.map(tile => (
                  <ModeTile
                    key={tile.key}
                    icon={tile.icon}
                    title={tile.title}
                    subtitle={tile.subtitle}
                    face={tile.face}
                    edge={tile.edge}
                    onPress={go(tile.onPress)}
                    testID={`mode-${tile.key}`}
                  />
                ))}
              </View>
            </>
          ) : null}

          <View style={styles.offline} accessibilityRole="header">
            <View style={styles.offlinePill}>
              <WifiOff size={18} />
              <Text style={styles.offlinePillText}>{t('home.noInternet')}</Text>
            </View>
            <Text style={styles.offlineText}>{t('home.onThisPhone')}</Text>
          </View>

          <Animated.View
            entering={motion(FadeInDown.delay(200).springify().damping(15))}
            style={styles.row}
          >
            <ModeTile
              icon="📱🤖"
              title={t('home.computer')}
              subtitle={t('home.computerSub')}
              face={colors.seat.red}
              edge={colors.seatDark.red}
              onPress={go(() => navigation.navigate('Setup', { game: 'ludo', mode: 'computer' }))}
              testID="mode-computer"
            />
            <ModeTile
              icon="👨‍👩‍👧"
              title={t('home.local')}
              subtitle={t('home.localSub')}
              face={colors.seat.green}
              edge={colors.seatDark.green}
              onPress={go(() => navigation.navigate('Setup', { game: 'ludo', mode: 'local' }))}
              testID="mode-local"
            />
          </Animated.View>
          <Animated.View
            entering={motion(FadeInDown.delay(310).springify().damping(15))}
            style={[styles.row, styles.secondRow]}
          >
            <ModeTile
              icon="👫🤝"
              title={t('home.team')}
              subtitle={t('home.teamSub')}
              face={colors.seat.blue}
              edge={colors.seatDark.blue}
              badge={t('home.badgeTeam')}
              onPress={go(() =>
                navigation.navigate('Setup', { game: 'ludo', mode: 'computer', variant: 'team' }),
              )}
              testID="mode-team"
            />
            <ModeTile
              icon={
                <>
                  <Text style={styles.tileEmoji}>🐍</Text>
                  <Ladder />
                </>
              }
              title={t('home.snakes')}
              subtitle={t('home.snakesSub')}
              face={colors.seat.yellow}
              edge={colors.seatDark.yellow}
              ink={colors.ink}
              badge={t('home.badgeNew')}
              onPress={go(() => navigation.navigate('Setup', { game: 'snakes', mode: 'computer' }))}
              testID="mode-snakes"
            />
          </Animated.View>

          {ONLINE_AVAILABLE ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('home.onlineSoon')}. ${t('home.onlineSoonSub')}`}
              accessibilityState={{ disabled: true }}
              onPress={onlineSoon}
              style={({ pressed }) => [styles.soonRow, pressed && styles.pressed]}
              testID="online-soon"
            >
              <View style={styles.globe}>
                <Text style={styles.globeIcon}>🌐</Text>
              </View>
              <View style={styles.soonTexts}>
                <Text style={styles.soonTitle}>{t('home.onlineSoon')}</Text>
                <Text style={styles.soonSub}>{t('home.onlineSoonSub')}</Text>
              </View>
              <View style={styles.lock}>
                <Text style={styles.lockText}>🔒 {t('home.soon')}</Text>
              </View>
            </Pressable>
          )}

          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('home.changeLanguage')}
              onPress={go(() => navigation.navigate('Language'))}
              style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              testID="change-language"
            >
              <Text style={styles.chipIcon}>🗣️</Text>
              <Text style={styles.chipText}>{t('home.languageChip')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('home.howToPlay')}
              onPress={openRules}
              style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              testID="how-to-play"
            >
              <Text style={styles.chipIcon}>❓</Text>
              <Text style={styles.chipText}>{t('home.howToPlay')}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {toast ? <Toast key={toast} message={toast} onDone={clearToast} /> : null}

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

const PARCHMENT = colors.background;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  statusSky: { backgroundColor: SKY.top },
  column: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  pill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    minHeight: sizes.minTouch,
    paddingVertical: 3,
    paddingLeft: 3,
    paddingRight: spacing.m,
    borderRadius: radii.round,
    borderWidth: 1.5,
    borderColor: 'rgba(255,244,222,0.47)',
    backgroundColor: colors.secondaryDark,
  },
  pillTexts: { flexShrink: 1, gap: 2 },
  pillName: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 19, color: PARCHMENT },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillSmall: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    color: PARCHMENT,
  },
  xpTrack: {
    width: 44,
    height: 6,
    borderRadius: radii.round,
    backgroundColor: 'rgba(255,244,222,0.25)',
    overflow: 'hidden',
  },
  xpFill: { height: 6, borderRadius: radii.round, backgroundColor: colors.marigold },
  pressed: { opacity: 0.85 },
  body: { paddingHorizontal: spacing.m, paddingTop: GAP + 2, gap: GAP },
  question: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 26, color: colors.ink },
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
  offline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.s,
    rowGap: spacing.xs,
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingLeft: spacing.s,
    paddingRight: 12,
    borderRadius: radii.round,
    backgroundColor: colors.leaf,
  },
  offlinePillText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, color: '#FFFFFF' },
  offlineText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.leafDark },
  row: { flexDirection: 'row', gap: GAP, alignItems: 'stretch' },
  // Room for the badges that sit on the second row's top edge.
  secondRow: { marginTop: 4 },
  tileEmoji: { fontSize: 28, lineHeight: 38 },
  ladder: { width: 20, height: 32, marginLeft: 4 },
  rail: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 4,
    borderRadius: 2,
    backgroundColor: '#B5651D',
    borderWidth: 1,
    borderColor: colors.border,
  },
  railLeft: { left: 0 },
  railRight: { right: 0 },
  rung: {
    position: 'absolute',
    left: 3,
    right: 3,
    height: 3,
    backgroundColor: '#D9894A',
  },
  soonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    minHeight: sizes.minTouch + 4,
    paddingVertical: 6,
    paddingLeft: spacing.s,
    paddingRight: 12,
    borderRadius: radii.m,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(107,84,68,0.6)',
    backgroundColor: colors.backgroundDeep,
  },
  globe: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
  },
  globeIcon: { fontSize: 19, lineHeight: 26 },
  soonTexts: { flex: 1 },
  soonTitle: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 19, color: colors.ink },
  soonSub: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16, color: colors.inkMuted },
  lock: {
    paddingHorizontal: spacing.s,
    paddingVertical: 4,
    borderRadius: radii.round,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  lockText: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 15, color: colors.ink },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.s,
  },
  chip: {
    minHeight: sizes.minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipIcon: { fontSize: 16, lineHeight: 22 },
  chipText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.ink },
});
