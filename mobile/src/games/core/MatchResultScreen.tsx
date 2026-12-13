import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { BigButton } from '../../core/design/BigButton';
import { Confetti } from '../../core/design/Confetti';
import { Screen } from '../../core/design/Screen';
import { Avatar } from '../../core/design/Avatar';
import { colors, fonts, radii, spacing, typography } from '../../core/design/tokens';
import { winsToNextLevel } from '../../features/home/homeState';
import { levelOf, levelProgress, XP } from '../../features/profile/profileSlice';
import { SEAT_COLORS, type SeatColor } from '../ludo/board/geometry';
import { winningTeam } from '../ludo/engine/ludo';
import { finalRanking, matchCleared, offlineMatchStarted } from '../ludo/match/ludoMatchSlice';
import { ownerWon, rotatedColors } from '../ludo/match/seats';
import {
  snakesMatchCleared,
  snakesMatchStarted,
  snakesRanking,
} from '../snakes/match/snakesMatchSlice';
import { seatAvatar, seatName } from './names';
import { newOfflineSeed } from './seed';
import { useMotion } from '../../core/design/motion';

type Props = NativeStackScreenProps<RootStackParamList, 'Result'>;

const MEDALS = ['🥇', '🥈', '🥉'];

interface Row {
  readonly player: number;
  readonly name: string;
  readonly avatar: string;
  readonly color: SeatColor;
}

/**
 * The end of an offline match (Ludo or Snakes & Ladders), redesign step 9: confetti once on a win,
 * the trophy (🙂 after a loss), who won, a reward card with the stars earned and the level bar,
 * the finishing order as a podium in seat colours, then Leaf "Play again" and "Home". The stars
 * were already added when the match ended; nothing here needs claiming.
 */
export function MatchResultScreen({ navigation, route }: Props) {
  const { game: kind } = route.params;
  const ludo = useAppSelector(state => state.ludoMatch);
  const profile = useAppSelector(state => state.profile);
  const snakes = useAppSelector(state => state.snakesMatch);
  const dispatch = useAppDispatch();
  const tap = useTapSound();
  const { t } = useTranslation();
  const motion = useMotion();

  const match = kind === 'ludo' ? ludo : snakes;
  const ranking = (kind === 'ludo' ? finalRanking(ludo) : snakesRanking(snakes)) ?? [];
  const local = match.mode === 'local';
  const name = (player: number) =>
    seatName(t, match.players, match.controllers, player, match.mode);
  const ludoColors = rotatedColors(ludo.colorOffset);
  const colorOf = (player: number): SeatColor =>
    kind === 'ludo'
      ? ludoColors[ludo.game?.seats[player] ?? 0] ?? 'red'
      : SEAT_COLORS[player] ?? 'red';
  const rows: Row[] = ranking.map(player => ({
    player,
    name: name(player),
    avatar: seatAvatar(match.players, match.controllers, player),
    color: colorOf(player),
  }));

  const team = kind === 'ludo' && ludo.game ? winningTeam(ludo.game) : null;
  const winner = ranking[0];
  const youWon =
    winner !== undefined &&
    (kind === 'ludo' && ludo.game ? ownerWon(ludo.game, ranking) : winner === 0);
  const celebrate = youWon || local;
  // The stars this match added to the profile (matchRecorded ran as the match ended).
  const earned = youWon ? XP.win : XP.finish;
  const levelNow = levelOf(profile.xp);
  const levelBefore = levelOf(Math.max(0, profile.xp - earned));
  const wins = winsToNextLevel(profile.xp);

  let headline = t('result.title');
  if (team) {
    headline =
      youWon && !local
        ? t('result.yourTeamWon')
        : t('result.teamWon', { a: name(team[0] ?? 0), b: name(team[1] ?? 2) });
  } else if (winner !== undefined) {
    headline = local
      ? t('result.playerWon', { name: name(winner) })
      : youWon
      ? t('result.youWon')
      : t('result.otherWon', { name: name(winner) });
  }

  useEffect(() => {
    tap(celebrate ? 'win' : 'lose');
    // Plays once when the result appears.
  }, [tap, celebrate]);

  const playAgain = () => {
    tap();
    if (kind === 'ludo' && ludo.game) {
      dispatch(
        offlineMatchStarted({
          config: ludo.game.config,
          controllers: ludo.controllers,
          players: ludo.players.length > 0 ? ludo.players : undefined,
          difficulty: ludo.difficulty,
          mode: ludo.mode,
          colorOffset: ludo.colorOffset,
          seed: newOfflineSeed(),
        }),
      );
      navigation.replace('LudoGame');
    } else if (kind === 'snakes' && snakes.game) {
      dispatch(
        snakesMatchStarted({
          config: snakes.game.config,
          board: snakes.board,
          players: snakes.players,
          mode: snakes.mode,
          seed: newOfflineSeed(),
        }),
      );
      navigation.replace('SnakesGame');
    }
  };

  const goHome = () => {
    tap();
    dispatch(kind === 'ludo' ? matchCleared() : snakesMatchCleared());
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };

  return (
    <View style={styles.fill}>
      <Screen toran>
        {/* Only the trophy zooms: scaling Devanagari text mid-animation garbles it on some phones. */}
        <View style={styles.hero}>
          <Animated.View
            entering={motion(ZoomIn.springify().damping(12))}
            style={[styles.badge, celebrate ? styles.badgeWon : styles.badgeLost]}
          >
            <Text style={styles.badgeIcon}>{celebrate ? '🏆' : '🙂'}</Text>
          </Animated.View>
          <Animated.View
            entering={motion(FadeInDown.delay(150).duration(400))}
            style={styles.heroTexts}
          >
            <Text style={styles.title}>{t('result.title')}</Text>
            <Text style={styles.headline} testID="result-headline" accessibilityRole="header">
              {headline}
            </Text>
            <Text style={styles.cheer}>{celebrate ? t('result.cheer') : t('result.tryAgain')}</Text>
          </Animated.View>
        </View>

        <Animated.View
          entering={motion(FadeInDown.delay(200).duration(400))}
          style={styles.reward}
          accessible
          accessibilityLabel={`+${earned} ⭐, ${t('home.level', { level: levelNow })}, ${t(
            wins === 1 ? 'home.winToLevel' : 'home.winsToLevel',
            { count: wins, level: levelNow + 1 },
          )}`}
          testID="reward"
        >
          <Avatar emoji={profile.avatar} size={52} level={levelNow} />
          <View style={styles.rewardTexts}>
            <View style={styles.rewardTop}>
              <Text style={styles.stars}>+{earned} ⭐</Text>
              <Text style={styles.level} numberOfLines={1}>
                {levelNow > levelBefore
                  ? `${t('home.level', { level: levelBefore })} → ${levelNow}`
                  : t('home.level', { level: levelNow })}
              </Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.trackFill,
                  { width: `${Math.round(levelProgress(profile.xp) * 100)}%` },
                ]}
              />
            </View>
            <Text style={styles.next} numberOfLines={2}>
              {t(wins === 1 ? 'home.winToLevel' : 'home.winsToLevel', {
                count: wins,
                level: levelNow + 1,
              })}
            </Text>
          </View>
        </Animated.View>

        <View style={styles.podium}>
          {rows.map((row, index) => {
            const first = index === 0 || (team !== null && team.includes(row.player));
            return (
              <Animated.View
                key={row.player}
                entering={motion(FadeInDown.delay(300 + index * 120).springify())}
                style={[
                  styles.step,
                  { borderColor: colors.seat[row.color] },
                  first && styles.stepFirst,
                ]}
                accessible
                accessibilityLabel={`${t('result.place', { place: index + 1 })}: ${row.name}`}
              >
                {MEDALS[index] ? (
                  <Text style={styles.medal}>{MEDALS[index]}</Text>
                ) : (
                  <Text style={styles.placeNumber}>{index + 1}</Text>
                )}
                <Text style={styles.stepAvatar}>{row.avatar}</Text>
                <Text style={styles.stepName} numberOfLines={1}>
                  {row.name}
                </Text>
              </Animated.View>
            );
          })}
        </View>

        <View style={styles.spacer} />
        <BigButton
          icon="🔁"
          label={t('result.playAgain')}
          variant="leaf"
          onPress={playAgain}
          testID="play-again"
        />
        <BigButton
          icon="🏠"
          label={t('result.home')}
          variant="plain"
          onPress={goHome}
          testID="go-home"
        />
      </Screen>
      {celebrate && <Confetti />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.s },
  heroTexts: { alignItems: 'center', gap: spacing.xs },
  // The trophy in a glowing circle: a soft marigold halo ring round a light disc (no blur).
  badge: {
    width: 116,
    height: 116,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 5,
    marginBottom: spacing.s,
  },
  badgeWon: {
    backgroundColor: '#FFE9A8',
    borderColor: colors.marigold,
    shadowColor: colors.marigold,
    elevation: 12,
  },
  badgeLost: { backgroundColor: colors.surface, borderColor: colors.diceEdge },
  badgeIcon: { fontSize: 58, lineHeight: 76 },
  title: { ...typography.caption, color: colors.inkMuted },
  headline: { ...typography.title, color: colors.primary, textAlign: 'center' },
  cheer: { ...typography.body, color: colors.inkMuted, textAlign: 'center' },
  reward: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    padding: spacing.m,
    borderRadius: radii.l,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rewardTexts: { flex: 1, gap: 6 },
  rewardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, flexWrap: 'wrap' },
  stars: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 30, color: colors.marigoldDark },
  level: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.ink },
  track: {
    height: 10,
    borderRadius: radii.round,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.backgroundDeep,
    overflow: 'hidden',
  },
  trackFill: { height: '100%', backgroundColor: colors.marigold },
  next: { ...typography.caption, color: colors.inkMuted },
  podium: { flexDirection: 'row', gap: spacing.s },
  step: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.s,
    paddingHorizontal: 4,
    borderRadius: radii.m,
    borderWidth: 3,
    backgroundColor: colors.surface,
  },
  stepFirst: { backgroundColor: colors.marigold },
  medal: { fontSize: 26, lineHeight: 34 },
  placeNumber: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 34, color: colors.ink },
  stepAvatar: { fontSize: 28, lineHeight: 36 },
  stepName: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.ink },
  spacer: { flexGrow: 1 },
});
