import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useEventSounds, useEventVibration } from '../../core/audio/useAudio';
import { Confetti } from '../../core/design/Confetti';
import { Screen } from '../../core/design/Screen';
import { BOARD_LOOKS, colors, typography } from '../../core/design/tokens';
import { SEAT_COLORS } from '../../games/ludo/board/geometry';
import { ludoCues } from '../../games/ludo/match/cues';
import { hapticFor } from '../../games/ludo/match/feedback';
import { TIMING } from '../../games/ludo/match/presets';
import { eventMessage, shownDice } from '../../games/ludo/match/status';
import { LudoTable } from '../../games/ludo/screens/LudoTable';
import { canRoll, myMovableTokens, myTurn } from './onlineSlice';
import { useOnlineService } from './OnlineServiceContext';

type Props = NativeStackScreenProps<RootStackParamList, 'OnlineGame'>;

/** FR-07: an online Ludo match. The server decides everything; this screen shows and asks. */
export function OnlineGameScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const service = useOnlineService();
  const online = useAppSelector(state => state.online);
  const theme = useAppSelector(state => state.settings.theme);
  const look = BOARD_LOOKS[theme];
  const game = online.game;
  const movable = myMovableTokens(online);
  useEventSounds(useMemo(() => ludoCues(online.lastEvents), [online.lastEvents]));
  useEventVibration(hapticFor(online.lastEvents), online.lastEvents);

  // Like offline play: with a single token to move, play it automatically. Keyed on the update's
  // seq so the timer starts once per update, not on every render (the service also sends at most
  // one move per seq).
  const onlyToken = movable.length === 1 ? movable[0] : undefined;
  useEffect(() => {
    if (onlyToken === undefined) {
      return undefined;
    }
    const timer = setTimeout(
      () => service.move({ type: 'move', token: onlyToken }),
      TIMING.forcedMoveMs,
    );
    return () => clearTimeout(timer);
  }, [online.seq, onlyToken, service]);

  if (!game) {
    return (
      <Screen>
        <Text style={styles.info}>{t('online.connecting')}</Text>
      </Screen>
    );
  }

  const name = (player: number) => (player === online.you ? t('ludo.you') : t('online.friend'));
  const winner = online.phase === 'over' ? game.finished[0] : undefined;
  const notice = eventMessage(online.lastEvents);
  const instruction =
    online.phase === 'over'
      ? t('result.title')
      : myTurn(online)
      ? canRoll(online)
        ? t('ludo.yourTurn')
        : t('ludo.pickToken')
      : t('ludo.waiting', { name: name(game.current) });
  const currentColor = colors.seat[SEAT_COLORS[game.seats[game.current] ?? 0] ?? 'red'];
  const headline =
    winner !== undefined
      ? winner === online.you
        ? t('result.youWon')
        : t('result.otherWon', { name: name(winner) })
      : notice
      ? t(notice.key)
      : null;

  return (
    <View style={styles.fill}>
      <LudoTable
        players={game.tokens.map((tokens, player) => ({
          name: name(player),
          avatar: player === online.you ? '🙂' : '🧑',
          color: SEAT_COLORS[game.seats[player] ?? 0] ?? 'red',
          seat: game.seats[player] ?? 0,
          tokens,
        }))}
        current={online.phase === 'over' ? null : game.current}
        turnLabel={t('ludo.turn')}
        board={{
          game,
          movableTokens: movable,
          onTokenPress: token => service.move({ type: 'move', token }),
          tokenLabel: (player, token) =>
            t('ludo.token', {
              color: t(`colors.${SEAT_COLORS[game.seats[player] ?? 0]}`),
              number: token + 1,
            }),
          viewerSeat: game.seats[online.you ?? 0] ?? 0,
          look,
        }}
        dice={{
          value: shownDice(game, online.lastRoll),
          rollKey: online.lastRoll,
          enabled: canRoll(online),
          color: currentColor,
          label: t('ludo.roll'),
          onRoll: () => service.move({ type: 'roll' }),
        }}
        notice={headline}
        noticeKey={online.seq}
        instruction={instruction}
        warning={online.connection === 'reconnecting' ? t('online.reconnecting') : null}
        leaveLabel={online.phase === 'over' ? t('result.home') : t('ludo.leave')}
        soundLabel={t('settings.sound')}
        onLeave={() => {
          service.leave();
          navigation.navigate('Home');
        }}
        accent={currentColor}
        table={look.table}
      />
      {winner !== undefined && winner === online.you && <Confetti />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  info: { ...typography.body, color: colors.ink, textAlign: 'center' },
});
