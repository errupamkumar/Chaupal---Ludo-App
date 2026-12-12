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
import { colors, radii, spacing, typography } from '../../core/design/tokens';
import { useSpokenLine } from '../../core/voice/useVoice';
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

const MEDALS = ['🥇', '🥈', '🥉', '🎖️'];

interface Row {
  readonly player: number;
  readonly name: string;
  readonly avatar: string;
  readonly color: SeatColor;
}

/** The end of an offline match (Ludo or Snakes & Ladders): who won, the ranking, play again. */
export function MatchResultScreen({ navigation, route }: Props) {
  const { game: kind } = route.params;
  const ludo = useAppSelector(state => state.ludoMatch);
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
  // The winner is announced aloud once, after the fanfare starts.
  useSpokenLine({ text: headline, delayMs: 700 }, 'result');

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
            <Text style={styles.badgeIcon}>
              {celebrate ? '🏆' : kind === 'snakes' ? '🐍' : '🎲'}
            </Text>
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

        <View style={styles.ranking}>
          {rows.map((row, index) => {
            const first = index === 0 || (team !== null && team.includes(row.player));
            return (
              <Animated.View
                key={row.player}
                entering={motion(FadeInDown.delay(250 + index * 120).springify())}
                style={[styles.row, first && styles.rowFirst]}
                accessible
                accessibilityLabel={`${t('result.place', { place: index + 1 })}: ${row.name}`}
              >
                <Text style={styles.medal}>{MEDALS[index] ?? MEDALS[MEDALS.length - 1]}</Text>
                <View
                  style={[
                    styles.pawn,
                    {
                      backgroundColor: colors.seat[row.color],
                      borderColor: colors.seatDark[row.color],
                    },
                  ]}
                >
                  <Text style={styles.pawnAvatar}>{row.avatar}</Text>
                </View>
                <Text style={[styles.name, first && styles.nameFirst]} numberOfLines={1}>
                  {row.name}
                </Text>
                <Text style={styles.place}>{t('result.place', { place: index + 1 })}</Text>
              </Animated.View>
            );
          })}
        </View>

        <BigButton
          icon="🔁"
          label={t('result.playAgain')}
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
  badge: {
    width: 116,
    height: 116,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderBottomWidth: 8,
    marginBottom: spacing.s,
  },
  badgeWon: { backgroundColor: colors.marigold, borderColor: colors.marigoldDark },
  badgeLost: { backgroundColor: colors.surface, borderColor: colors.inkMuted },
  badgeIcon: { fontSize: 58, lineHeight: 76 },
  title: { ...typography.caption, color: colors.inkMuted, textTransform: 'uppercase' },
  headline: { ...typography.title, color: colors.primary, textAlign: 'center' },
  cheer: { ...typography.body, color: colors.ink, textAlign: 'center' },
  ranking: { gap: spacing.s },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    minHeight: 64,
    paddingHorizontal: spacing.m,
    borderRadius: radii.m,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowFirst: { backgroundColor: '#FFF1C7', borderColor: colors.marigoldDark, minHeight: 76 },
  medal: { fontSize: 30, lineHeight: 40 },
  pawn: {
    width: 40,
    height: 40,
    borderRadius: radii.round,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pawnAvatar: { fontSize: 20, lineHeight: 26 },
  name: { ...typography.heading, color: colors.ink, flex: 1 },
  nameFirst: { color: colors.primaryDark },
  place: { ...typography.caption, color: colors.inkMuted },
});
