import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import type { RootStackParamList } from '../../../app/navigation';
import type { Cue } from '../../../core/audio/sounds';
import { useEventSounds, useEventVibration } from '../../../core/audio/useAudio';
import { BigButton } from '../../../core/design/BigButton';
import { Screen } from '../../../core/design/Screen';
import { BOARD_LOOKS, colors } from '../../../core/design/tokens';
import { matchRecorded } from '../../../features/profile/profileSlice';
import { seatAvatar, seatName } from '../../core/names';
import { useLeaveGuard } from '../../core/useLeaveGuard';
import type { SeatColor } from '../board/geometry';
import { partnerOf } from '../engine/ludo';
import type { LudoState } from '../engine/types';
import { ludoCues } from '../match/cues';
import { hapticFor } from '../match/feedback';
import {
  currentController,
  finalRanking,
  forcedHumanMove,
  moveRequested,
  movableTokensForHuman,
  pendingBotMove,
  type LudoMatchState,
} from '../match/ludoMatchSlice';
import { TIMING } from '../match/presets';
import { ownerWon, rotatedColors } from '../match/seats';
import { eventMessage, shownDice } from '../match/status';
import { LudoTable } from './LudoTable';

type Props = NativeStackScreenProps<RootStackParamList, 'LudoGame'>;

/** The instruction line for the current turn. */
function instructionFor(
  match: LudoMatchState,
  game: LudoState,
  name: (player: number) => string,
): { key: string; params?: Record<string, string> } {
  if (match.controllers[game.current] !== 'human') {
    return { key: 'ludo.waiting', params: { name: name(game.current) } };
  }
  if (match.mode === 'local') {
    return {
      key: game.phase === 'move' ? 'ludo.pickTokenOf' : 'ludo.turnOf',
      params: { name: name(game.current) },
    };
  }
  return { key: game.phase === 'move' ? 'ludo.pickToken' : 'ludo.yourTurn' };
}

/** FR-06: offline Ludo against the computer (three levels) or friends on one phone, incl. Team Up. */
export function LudoGameScreen({ navigation }: Props) {
  const match = useAppSelector(state => state.ludoMatch);
  const theme = useAppSelector(state => state.settings.theme);
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const game = match.game;
  const look = BOARD_LOOKS[theme];
  const seatColors = useMemo(() => rotatedColors(match.colorOffset), [match.colorOffset]);

  const name = useCallback(
    (player: number) => seatName(t, match.players, match.controllers, player, match.mode),
    [t, match.players, match.controllers, match.mode],
  );

  const cues = useMemo<Cue[]>(() => {
    const base = ludoCues(match.lastEvents);
    const toHuman = match.lastEvents.some(
      e => e.type === 'turnChanged' && match.controllers[e.player] === 'human',
    );
    return toHuman && match.mode === 'computer' ? [...base, { sound: 'turn', delayMs: 450 }] : base;
  }, [match.lastEvents, match.controllers, match.mode]);
  useEventSounds(cues);
  useEventVibration(hapticFor(match.lastEvents), match.lastEvents);
  // Back or 🏠 during a game asks first; the computer waits while the question is open.
  const guard = useLeaveGuard(game !== null && game.phase !== 'over');

  // The computer plays its turn after a short, readable pause.
  useEffect(() => {
    const move = guard.paused ? null : pendingBotMove(match);
    if (!move) {
      return undefined;
    }
    const timer = setTimeout(() => dispatch(moveRequested(move)), TIMING.botThinkMs);
    return () => clearTimeout(timer);
  }, [match, dispatch, guard.paused]);

  // With only one token to move, the human's move is played automatically.
  useEffect(() => {
    const move = guard.paused ? null : forcedHumanMove(match);
    if (!move) {
      return undefined;
    }
    const timer = setTimeout(() => dispatch(moveRequested(move)), TIMING.forcedMoveMs);
    return () => clearTimeout(timer);
  }, [match, dispatch, guard.paused]);

  // At the end: count the match on the profile (once per match) and show the result.
  useEffect(() => {
    const ranking = finalRanking(match);
    if (!ranking || !game) {
      return undefined;
    }
    dispatch(
      matchRecorded({ game: 'ludo', matchKey: game.rng.seed, won: ownerWon(game, ranking) }),
    );
    const timer = setTimeout(() => navigation.replace('Result', { game: 'ludo' }), 900);
    return () => clearTimeout(timer);
  }, [match, game, dispatch, navigation]);

  if (!game) {
    return (
      <Screen>
        <BigButton icon="🏠" label={t('result.home')} onPress={() => navigation.popTo('Home')} />
      </Screen>
    );
  }

  const colorOf = (player: number): SeatColor => seatColors[game.seats[player] ?? 0] ?? 'red';
  const currentColor = colors.seat[colorOf(game.current)];
  const notice = eventMessage(match.lastEvents);
  const instruction = instructionFor(match, game, name);

  return (
    <>
      <LudoTable
        players={game.tokens.map((tokens, player) => {
          const partner = partnerOf(game.config, player);
          return {
            name: name(player),
            avatar: seatAvatar(match.players, match.controllers, player),
            color: colorOf(player),
            seat: game.seats[player] ?? 0,
            tokens,
            tag: partner === null ? undefined : `🤝 ${t(`colors.${colorOf(partner)}`)}`,
          };
        })}
        current={game.phase === 'over' ? null : game.current}
        turnLabel={t('ludo.turn')}
        board={{
          game,
          movableTokens: movableTokensForHuman(match),
          onTokenPress: token => dispatch(moveRequested({ type: 'move', token })),
          tokenLabel: (player, token) =>
            t('ludo.token', { color: t(`colors.${colorOf(player)}`), number: token + 1 }),
          seatColors,
          viewerSeat: game.seats[0] ?? 0,
          look,
        }}
        dice={{
          value: shownDice(game, match.lastRoll),
          rollKey: match.lastRoll,
          enabled: currentController(match) === 'human' && game.phase === 'roll',
          color: currentColor,
          label: t('ludo.roll'),
          onRoll: () => dispatch(moveRequested({ type: 'roll' })),
        }}
        notice={notice ? t(notice.key) : null}
        noticeKey={match.moveCount}
        instruction={t(instruction.key, instruction.params)}
        leaveLabel={t('ludo.leave')}
        soundLabel={t('settings.sound')}
        onLeave={() => navigation.popTo('Home')}
        accent={currentColor}
        table={look.table}
      />
      {guard.dialog}
    </>
  );
}
