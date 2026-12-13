import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import type { RootStackParamList } from '../../../app/navigation';
import { useEventSounds, useEventVibration } from '../../../core/audio/useAudio';
import { BigButton } from '../../../core/design/BigButton';
import { Screen } from '../../../core/design/Screen';
import { BOARD_LOOKS } from '../../../core/design/tokens';
import { matchRecorded } from '../../../features/profile/profileSlice';
import { ROLL_HINT_TURNS, useHumanRolls } from '../../core/GameTable';
import { seatAvatar, seatName } from '../../core/names';
import { useLeaveGuard } from '../../core/useLeaveGuard';
import { SEAT_COLORS } from '../../ludo/board/geometry';
import { animationMs } from '../board/geometry';
import { turnBell } from '../../../core/audio/sounds';
import { snakesCues, snakesHaptic } from '../match/cues';
import { SNAKES_TIMING } from '../match/presets';
import {
  currentSnakesController,
  snakesNotice,
  snakesRanking,
  snakesRolled,
} from '../match/snakesMatchSlice';
import { SnakesTable } from './SnakesTable';

type Props = NativeStackScreenProps<RootStackParamList, 'SnakesGame'>;

/**
 * FR-05: offline Snakes & Ladders against the computer or friends on one phone, on the same
 * evening-sky table as Ludo (redesign step 8).
 */
export function SnakesGameScreen({ navigation }: Props) {
  const match = useAppSelector(state => state.snakesMatch);
  const theme = useAppSelector(state => state.settings.theme);
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const game = match.game;
  const settleMs = animationMs(match.lastEvents, SNAKES_TIMING.stepMs, SNAKES_TIMING.jumpMs);

  const name = useCallback(
    (player: number) => seatName(t, match.players, match.controllers, player, match.mode),
    [t, match.players, match.controllers, match.mode],
  );
  // Rolls made by the people at the phone in this match (for the first turns' hint).
  const humanRolls = useHumanRolls(match.lastRoll, match.controllers);
  // The board's sounds, then the bell when the dice come to a person at the phone.
  useEventSounds(
    useMemo(() => {
      const base = snakesCues(match.lastEvents);
      const bell = turnBell(
        match.lastEvents,
        player => match.controllers[player] === 'human',
        settleMs,
      );
      return bell ? [...base, bell] : base;
    }, [match.lastEvents, match.controllers, settleMs]),
  );
  useEventVibration(snakesHaptic(match.lastEvents), match.lastEvents);

  // Back or 🏠 during a game asks first; the computer waits while the question is open.
  const guard = useLeaveGuard(game !== null && game.phase !== 'over');

  // The computer rolls once the last move has finished animating.
  const botTurn = currentSnakesController(match) === 'bot' && !guard.paused;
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
        <BigButton icon="🏠" label={t('result.home')} onPress={() => navigation.popTo('Home')} />
      </Screen>
    );
  }

  const humanTurn = currentSnakesController(match) === 'human';
  const noticeKey = snakesNotice(match.lastEvents);
  const mover = match.lastEvents.find(e => e.type === 'rolled')?.player;
  const instruction = !humanTurn
    ? t('snakes.waiting', { name: name(game.current) })
    : match.mode === 'local'
    ? t('snakes.turnOf', { name: name(game.current) })
    : t('snakes.yourTurn');

  return (
    <>
      <SnakesTable
        config={game.config}
        positions={game.positions}
        players={game.positions.map((square, player) => ({
          name: name(player),
          avatar: seatAvatar(match.players, match.controllers, player),
          color: SEAT_COLORS[player] ?? 'red',
          square,
        }))}
        current={game.phase === 'over' ? null : game.current}
        title={t('ludo.title', {
          game: t('home.snakes'),
          mode: t(`ludo.mode.${match.mode === 'local' ? 'local' : 'computer'}`),
        })}
        lastEvents={match.lastEvents}
        look={BOARD_LOOKS[theme]}
        dice={{
          value: match.lastRoll?.value ?? null,
          rollKey: match.lastRoll ? match.moveCount : null,
          rolledBy: match.lastRoll?.player ?? null,
          enabled: humanTurn,
          label: t('ludo.roll'),
          onRoll: () => dispatch(snakesRolled()),
        }}
        notice={
          noticeKey ? `${mover !== undefined ? `${name(mover)}: ` : ''}${t(noticeKey)}` : null
        }
        noticeKey={match.moveCount}
        noticeDelayMs={Math.max(0, settleMs - 300)}
        instruction={instruction}
        rollHint={humanRolls < ROLL_HINT_TURNS ? t('ludo.tapToRoll') : null}
        labels={{
          leave: t('ludo.leave'),
          sound: t('settings.sound'),
          turn: t('ludo.turn'),
          start: t('snakes.start'),
        }}
        onLeave={() => navigation.popTo('Home')}
      />
      {guard.dialog}
    </>
  );
}
