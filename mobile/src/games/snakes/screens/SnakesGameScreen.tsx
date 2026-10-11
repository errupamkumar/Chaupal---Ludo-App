import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import type { RootStackParamList } from '../../../app/navigation';
import { useEventSounds, useEventVibration } from '../../../core/audio/useAudio';
import { BigButton } from '../../../core/design/BigButton';
import { IconButton } from '../../../core/design/IconButton';
import { Screen } from '../../../core/design/Screen';
import { BOARD_LOOKS, colors, radii, spacing, typography } from '../../../core/design/tokens';
import { matchRecorded } from '../../../features/profile/profileSlice';
import { settingToggled } from '../../../features/settings/settingsSlice';
import { seatAvatar, seatName } from '../../core/names';
import { Dice } from '../../ludo/board/Dice';
import { SEAT_COLORS, type SeatColor } from '../../ludo/board/geometry';
import { PlayerStrip } from '../../ludo/board/PlayerStrip';
import { animationMs } from '../board/geometry';
import { SnakesBoard } from '../board/SnakesBoard';
import { snakesCues, snakesHaptic } from '../match/cues';
import { SNAKES_TIMING } from '../match/presets';
import {
  currentSnakesController,
  snakesNotice,
  snakesRanking,
  snakesRolled,
} from '../match/snakesMatchSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'SnakesGame'>;

/** FR-05: offline Snakes & Ladders against the computer or friends on one phone. */
export function SnakesGameScreen({ navigation }: Props) {
  const match = useAppSelector(state => state.snakesMatch);
  const theme = useAppSelector(state => state.settings.theme);
  const sound = useAppSelector(state => state.settings.sound);
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const game = match.game;
  const look = BOARD_LOOKS[theme];
  const settleMs = animationMs(match.lastEvents, SNAKES_TIMING.stepMs, SNAKES_TIMING.jumpMs);

  const name = useCallback(
    (player: number) => seatName(t, match.players, match.controllers, player, match.mode),
    [t, match.players, match.controllers, match.mode],
  );
  useEventSounds(useMemo(() => snakesCues(match.lastEvents), [match.lastEvents]));
  useEventVibration(snakesHaptic(match.lastEvents), match.lastEvents);

  // The computer rolls once the last move has finished animating.
  const botTurn = currentSnakesController(match) === 'bot';
  useEffect(() => {
    if (!botTurn) {
      return undefined;
    }
    const timer = setTimeout(() => dispatch(snakesRolled()), SNAKES_TIMING.botThinkMs + settleMs);
    return () => clearTimeout(timer);
  }, [botTurn, match.moveCount, settleMs, dispatch]);

  // At the end: count the match on the profile (once) and show the result.
  const ranking = snakesRanking(match);
  useEffect(() => {
    if (!ranking || !game) {
      return undefined;
    }
    dispatch(matchRecorded({ game: 'snakes', matchKey: game.rng.seed, won: ranking[0] === 0 }));
    const timer = setTimeout(
      () => navigation.replace('Result', { game: 'snakes' }),
      settleMs + 900,
    );
    return () => clearTimeout(timer);
  }, [ranking, game, settleMs, dispatch, navigation]);

  if (!game) {
    return (
      <Screen>
        <BigButton icon="🏠" label={t('result.home')} onPress={() => navigation.navigate('Home')} />
      </Screen>
    );
  }

  const colorOf = (player: number): SeatColor => SEAT_COLORS[player] ?? 'red';
  const current = game.phase === 'over' ? null : game.current;
  const currentColor = colors.seat[colorOf(game.current)];
  const humanTurn = currentSnakesController(match) === 'human';
  const noticeKey = snakesNotice(match.lastEvents);
  const mover = match.lastEvents.find(e => e.type === 'rolled')?.player;
  const instruction = !humanTurn
    ? t('snakes.waiting', { name: name(game.current) })
    : match.mode === 'local'
    ? t('snakes.turnOf', { name: name(game.current) })
    : t('snakes.yourTurn');
  // Room for the player strip (~110), message (~70), dice (~130) and system bars on 5-inch phones.
  const boardSize = Math.min(width - 2 * spacing.m, height - 380);

  return (
    <Screen scroll={false} background={look.table}>
      <View style={styles.container}>
        <View style={styles.top}>
          <View style={styles.strip}>
            <PlayerStrip
              players={game.positions.map((square, player) => ({
                name: name(player),
                avatar: seatAvatar(match.players, match.controllers, player),
                color: colorOf(player),
                tokens: [],
                detail: `📍 ${square}`,
              }))}
              current={current}
              turnLabel={t('ludo.turn')}
            />
          </View>
        </View>
        <SnakesBoard
          config={game.config}
          positions={game.positions}
          colors={game.positions.map((_, player) => colorOf(player))}
          lastEvents={match.lastEvents}
          size={boardSize}
          look={look}
          startLabel={t('snakes.start')}
        />
        <View style={styles.bottom}>
          <IconButton
            icon="🏠"
            label={t('ludo.leave')}
            onPress={() => navigation.navigate('Home')}
            testID="leave-game"
          />
          <View style={[styles.message, { borderColor: currentColor }]}>
            {noticeKey ? (
              <Animated.Text
                key={match.moveCount}
                entering={ZoomIn.delay(Math.max(0, settleMs - 300))
                  .springify()
                  .damping(12)}
                style={styles.notice}
              >
                {mover !== undefined ? `${name(mover)}: ` : ''}
                {t(noticeKey)}
              </Animated.Text>
            ) : null}
            <Text style={styles.instruction}>{instruction}</Text>
          </View>
          <IconButton
            icon={sound ? '🔊' : '🔇'}
            label={t('settings.sound')}
            onPress={() => dispatch(settingToggled('sound'))}
            testID="toggle-sound"
          />
        </View>
        <Dice
          value={match.lastRoll?.value ?? null}
          rollKey={match.lastRoll ? match.moveCount : null}
          enabled={humanTurn}
          color={currentColor}
          label={t('ludo.roll')}
          onRoll={() => dispatch(snakesRolled())}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', gap: spacing.s, padding: spacing.m },
  top: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  strip: { flex: 1 },
  bottom: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  message: {
    flex: 1,
    minHeight: 60,
    justifyContent: 'center',
    borderWidth: 3,
    borderRadius: radii.m,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.s,
    backgroundColor: colors.surface,
  },
  notice: { ...typography.heading, color: colors.primary, textAlign: 'center' },
  instruction: { ...typography.body, color: colors.ink, textAlign: 'center' },
});
