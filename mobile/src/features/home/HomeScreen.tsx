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
import { ONLINE_AVAILABLE } from '../../core/network/endpoints';
import type { PlayMode } from '../../games/core/players';
import { isTerminal } from '../../games/ludo/engine/ludo';
import { isTerminal as isSnakesOver } from '../../games/snakes/engine/snakes';
import { levelOf, welcomeShown } from '../profile/profileSlice';
import type { LastSetup } from '../setup/lastSetup';
import { launchMatch } from '../setup/launchMatch';
import { DailyRewardSheet } from '../wallet/DailyRewardSheet';
import { useWallet } from '../wallet/useWallet';
import { HomeHero } from './HomeHero';
import { heroHeight } from './heroLayout';
import { homeButton, winsToNextLevel } from './homeState';
import { SKY } from './sky';
import { dayKey, isWelcomePending, markWelcomed, welcomeMs } from './welcome';
import { WelcomeOverlay, type WelcomeAction } from './WelcomeOverlay';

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

/** Phones at least this tall (dp, inside the system bars) get the roomy Home. */
const ROOMY_HEIGHT = 700;

/** The small picture of a saved or last game's mode, beside "Continue" and "Again". */
function modePicture(game: 'ludo' | 'snakes', mode: PlayMode, team: boolean): string {
  if (game === 'snakes') {
    return '🐍';
  }
  return team ? '👫' : mode === 'computer' ? '🤖' : '👨‍👩‍👧';
}

/**
 * Home (redesign round 2, icon-first): the evening-sky hero with the emblem and round buttons for
 * profile, language, help and settings; then one wide button chosen from saved data (learn /
 * continue / play again), two big tiles (computer, family) and three small ones (team, snakes, and
 * online as the one "coming soon" tile). Buttons carry a picture and one short word; the full
 * sentence is for the screen reader. A welcome greets a returning player once each time the app
 * opens.
 */
export function HomeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const tap = useTapSound();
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
  // 4 s for the first welcome of the day, 2 s later that day; fixed when Home first appears.
  const [welcomeDuration] = useState(() => welcomeMs(profile.lastWelcomeDay, dayKey()));
  useEffect(() => {
    if (welcomeOpen) {
      dispatch(welcomeShown(dayKey()));
    }
  }, [welcomeOpen, dispatch]);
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
  const roomy = window.height - insets.top - insets.bottom >= ROOMY_HEIGHT;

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
    setToast(t('home.onlineToast'));
  });

  const onlineTiles = [
    {
      key: 'online',
      icon: '🌐',
      title: t('home.tile.online'),
      a11yLabel: `${t('home.online')}. ${t('home.onlineSub')}`,
      ...tileColors.online,
      onPress: () => navigation.navigate('QuickMatch'),
    },
    {
      key: 'friends',
      icon: '🔑',
      title: t('home.friends'),
      a11yLabel: `${t('home.friends')}. ${t('home.friendsSub')}`,
      ...tileColors.friends,
      onPress: () => navigation.navigate('OnlineLobby'),
    },
  ];

  // The wide button(s) under the question, chosen from saved data; the welcome offers the first.
  const ludoTeam = ludo.game?.config.teams ?? false;
  const wide: (WelcomeAction & { testID: string; variant: 'secondary' | 'marigold' })[] = [];
  if (state === 'learn') {
    wide.push({
      icon: '🎓',
      label: t('home.btn.learn'),
      a11yLabel: t('home.learn'),
      variant: 'secondary',
      onPress: openRules,
      testID: 'learn',
    });
  }
  if (state === 'continue' && canResumeLudo) {
    wide.push({
      icon: '▶️',
      label: t('home.btn.continue'),
      a11yLabel: `${t('home.resume')}. ${t('home.savedLine', {
        game: gameName('ludo'),
        mode: modeName(ludo.mode, ludoTeam),
      })}`,
      extraIcon: modePicture('ludo', ludo.mode, ludoTeam),
      variant: 'marigold',
      onPress: go(() => navigation.navigate('LudoGame')),
      testID: 'resume',
    });
  }
  if (state === 'continue' && canResumeSnakes) {
    wide.push({
      icon: '▶️',
      label: t('home.btn.continue'),
      a11yLabel: `${t('home.resume')}. ${t('home.savedLine', {
        game: gameName('snakes'),
        mode: modeName(snakes.mode, false),
      })}`,
      extraIcon: modePicture('snakes', snakes.mode, false),
      variant: 'marigold',
      onPress: go(() => navigation.navigate('SnakesGame')),
      testID: 'resume-snakes',
    });
  }
  if (state === 'playAgain') {
    const last = profile.lastSetup;
    wide.push({
      icon: '🔁',
      label: t('home.btn.again'),
      a11yLabel: `${t('home.playAgain')}. ${last ? againLine(last) : t('home.playAgainSub')}`,
      extraIcon: last
        ? modePicture(last.game, last.mode, last.game === 'ludo' && last.variant === 'team')
        : undefined,
      variant: 'marigold',
      onPress: playAgain,
      testID: 'play-again-home',
    });
  }
  const firstAction = wide[0];
  const welcomeAction: WelcomeAction | undefined = firstAction && {
    ...firstAction,
    onPress: () => {
      closeWelcome();
      firstAction.onPress();
    },
  };

  const bar = (
    <>
      <View style={styles.barSide}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('home.profile')}: ${name || t('ludo.you')}, ${t('home.level', {
            level,
          })}, ${t(wins === 1 ? 'home.winToLevel' : 'home.winsToLevel', {
            count: wins,
            level: level + 1,
          })}`}
          onPress={go(() => navigation.navigate('Profile'))}
          style={({ pressed }) => [styles.face, pressed && styles.pressed]}
          testID="open-profile"
        >
          <Avatar emoji={profile.avatar} size={40} level={level} />
        </Pressable>
        <IconButton
          icon="अA"
          label={t('home.changeLanguage')}
          onPress={go(() => navigation.navigate('Language'))}
          testID="change-language"
          size={sizes.minTouch}
          tone="sky"
        />
      </View>
      <View style={styles.barSide}>
        <IconButton
          icon="❓"
          label={t('home.howToPlay')}
          onPress={openRules}
          testID="how-to-play"
          size={sizes.minTouch}
          tone="sky"
        />
        <IconButton
          icon="⚙️"
          label={t('home.settings')}
          onPress={go(() => navigation.navigate('Settings'))}
          testID="open-settings"
          size={sizes.minTouch}
          tone="sky"
        />
      </View>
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
          {roomy ? (
            <Animated.View entering={motion(FadeIn.delay(150).duration(400))}>
              <Text style={styles.question} accessibilityRole="header">
                {t('home.question')}
              </Text>
            </Animated.View>
          ) : null}

          {wide.map(action => (
            <BigButton
              key={action.testID}
              icon={action.icon}
              label={action.label}
              a11yLabel={action.a11yLabel}
              extraIcon={action.extraIcon}
              size={roomy ? 'l' : 'm'}
              variant={action.variant}
              onPress={action.onPress}
              testID={action.testID}
            />
          ))}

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
                    a11yLabel={tile.a11yLabel}
                    dense={!roomy}
                    face={tile.face}
                    edge={tile.edge}
                    onPress={go(tile.onPress)}
                    testID={`mode-${tile.key}`}
                  />
                ))}
              </View>
            </>
          ) : null}

          <Animated.View
            entering={motion(FadeInDown.delay(200).springify().damping(15))}
            style={styles.row}
          >
            <ModeTile
              icon="📱🤖"
              title={t('home.tile.computer')}
              a11yLabel={`${t('home.computer')}. ${t('home.computerSub')}`}
              dense={!roomy}
              face={colors.seat.red}
              edge={colors.seatDark.red}
              onPress={go(() => navigation.navigate('Setup', { game: 'ludo', mode: 'computer' }))}
              testID="mode-computer"
            />
            <ModeTile
              icon="👨‍👩‍👧"
              title={t('home.tile.family')}
              a11yLabel={`${t('home.local')}. ${t('home.localSub')}`}
              dense={!roomy}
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
              title={t('home.tile.team')}
              a11yLabel={`${t('home.team')}. ${t('home.teamSub')}`}
              size="compact"
              dense={!roomy}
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
              title={t('home.tile.snakes')}
              a11yLabel={`${t('home.snakes')}. ${t('home.snakesSub')}`}
              size="compact"
              dense={!roomy}
              face={colors.seat.yellow}
              edge={colors.seatDark.yellow}
              ink={colors.ink}
              badge={t('home.badgeNew')}
              onPress={go(() => navigation.navigate('Setup', { game: 'snakes', mode: 'computer' }))}
              testID="mode-snakes"
            />
            {ONLINE_AVAILABLE ? null : (
              <ModeTile
                icon="🌐"
                title={t('home.tile.online')}
                a11yLabel={`${t('home.onlineSoon')}. ${t('home.onlineSoonSub')}`}
                face={colors.secondary}
                edge={colors.secondaryDark}
                badge={`🔒 ${t('home.soon')}`}
                size="compact"
                dense={!roomy}
                soon
                onPress={onlineSoon}
                testID="online-soon"
              />
            )}
          </Animated.View>
        </View>
      </ScrollView>

      {toast ? <Toast key={toast} message={toast} onDone={clearToast} /> : null}

      {welcomeOpen ? (
        <WelcomeOverlay
          hello={name ? t('welcome.hello', { name }) : t('welcome.helloNoName')}
          line={newPlayer ? t('welcome.first') : t('welcome.back')}
          skipLabel={t('welcome.skip')}
          action={welcomeAction}
          durationMs={welcomeDuration}
          onDone={closeWelcome}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  statusSky: { backgroundColor: SKY.top },
  column: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
  barSide: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  // The profile button: the avatar with its level, on a marigold ring.
  face: {
    width: sizes.minTouch,
    height: sizes.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.marigold,
    backgroundColor: colors.secondaryDark,
  },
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
});
