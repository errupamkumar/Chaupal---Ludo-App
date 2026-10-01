import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import type { RootStackParamList } from '../../../app/navigation';
import { BigButton } from '../../../core/design/BigButton';
import { Screen } from '../../../core/design/Screen';
import { colors } from '../../../core/design/tokens';
import { SEAT_COLORS } from '../board/geometry';
import {
  currentController,
  finalRanking,
  forcedHumanMove,
  moveRequested,
  movableTokensForHuman,
  pendingBotMove,
} from '../match/ludoMatchSlice';
import { TIMING } from '../match/presets';
import { eventMessage, shownDice, turnMessage } from '../match/status';
import { useHaptics } from '../match/useHaptics';
import { LudoTable } from './LudoTable';

type Props = NativeStackScreenProps<RootStackParamList, 'LudoGame'>;

/** FR-06: offline Ludo against the computer. */
export function LudoGameScreen({ navigation }: Props) {
  const match = useAppSelector(state => state.ludoMatch);
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const game = match.game;
  useHaptics(match.lastEvents);

  const playerName = useCallback(
    (player: number) =>
      match.controllers[player] === 'human'
        ? t('ludo.you')
        : t('ludo.computer', { number: player }),
    [match.controllers, t],
  );

  // The computer plays its turn after a short, readable pause.
  useEffect(() => {
    const move = pendingBotMove(match);
    if (!move) {
      return undefined;
    }
    const timer = setTimeout(() => dispatch(moveRequested(move)), TIMING.botThinkMs);
    return () => clearTimeout(timer);
  }, [match, dispatch]);

  // With only one token to move, the human's move is played automatically.
  useEffect(() => {
    const move = forcedHumanMove(match);
    if (!move) {
      return undefined;
    }
    const timer = setTimeout(() => dispatch(moveRequested(move)), TIMING.forcedMoveMs);
    return () => clearTimeout(timer);
  }, [match, dispatch]);

  useEffect(() => {
    if (finalRanking(match)) {
      const timer = setTimeout(() => navigation.replace('LudoResult'), 900); // let the last hop land
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [match, navigation]);

  if (!game) {
    return (
      <Screen>
        <BigButton icon="🏠" label={t('result.home')} onPress={() => navigation.navigate('Home')} />
      </Screen>
    );
  }

  const currentColor = colors.seat[SEAT_COLORS[game.seats[game.current] ?? 0] ?? 'red'];
  const notice = eventMessage(match.lastEvents);
  const instruction = turnMessage(game, match.controllers, playerName);

  return (
    <LudoTable
      players={game.tokens.map((tokens, player) => ({
        name: playerName(player),
        avatar: match.controllers[player] === 'human' ? '🙂' : '🤖',
        seat: game.seats[player] ?? 0,
        tokens,
      }))}
      current={game.phase === 'over' ? null : game.current}
      turnLabel={t('ludo.turn')}
      board={{
        game,
        movableTokens: movableTokensForHuman(match),
        onTokenPress: token => dispatch(moveRequested({ type: 'move', token })),
        tokenLabel: (player, token) =>
          t('ludo.token', {
            color: t(`colors.${SEAT_COLORS[game.seats[player] ?? 0]}`),
            number: token + 1,
          }),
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
      onLeave={() => navigation.navigate('Home')}
      accent={currentColor}
    />
  );
}
