import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { IconButton } from '../../core/design/IconButton';
import { Screen } from '../../core/design/Screen';
import { colors, spacing, typography } from '../../core/design/tokens';
import { Dice } from '../../games/ludo/board/Dice';
import { LudoBoard } from '../../games/ludo/board/LudoBoard';
import { SEAT_COLORS } from '../../games/ludo/board/geometry';
import { TIMING } from '../../games/ludo/match/presets';
import { eventMessage, shownDice } from '../../games/ludo/match/status';
import { canRoll, myMovableTokens, myTurn } from './onlineSlice';
import { useOnlineService } from './OnlineServiceContext';

type Props = NativeStackScreenProps<RootStackParamList, 'OnlineGame'>;

/** FR-07: an online Ludo match. The server decides everything; this screen shows and asks. */
export function OnlineGameScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const service = useOnlineService();
  const online = useAppSelector(state => state.online);
  const { width, height } = useWindowDimensions();
  const game = online.game;
  const movable = myMovableTokens(online);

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
  const instruction = myTurn(online)
    ? canRoll(online)
      ? t('ludo.yourTurn')
      : t('ludo.pickToken')
    : t('ludo.waiting', { name: name(game.current) });
  const currentColor = colors.seat[SEAT_COLORS[game.seats[game.current] ?? 0] ?? 'red'];
  // Banner (~110), dice row (~100), gaps and system bars (~110) stay visible on 5-inch phones.
  const boardSize = Math.min(width - 2 * spacing.m, height - 320);

  return (
    <Screen scroll={false}>
      <View style={styles.container}>
        <View style={[styles.banner, { borderColor: currentColor }]}>
          {online.connection === 'reconnecting' && (
            <Text style={styles.warning}>{t('online.reconnecting')}</Text>
          )}
          <Text style={styles.notice}>
            {winner !== undefined
              ? winner === online.you
                ? t('result.youWon')
                : t('result.otherWon', { name: name(winner) })
              : notice
              ? t(notice.key)
              : ' '}
          </Text>
          <Text style={styles.info}>
            {online.phase === 'over' ? t('result.title') : instruction}
          </Text>
        </View>
        <LudoBoard
          game={game}
          size={boardSize}
          movableTokens={movable}
          onTokenPress={token => service.move({ type: 'move', token })}
          tokenLabel={(player, token) =>
            t('ludo.token', {
              color: t(`colors.${SEAT_COLORS[game.seats[player] ?? 0]}`),
              number: token + 1,
            })
          }
        />
        <View style={styles.diceRow}>
          <IconButton
            icon="🏠"
            label={online.phase === 'over' ? t('result.home') : t('ludo.leave')}
            onPress={() => {
              service.leave();
              navigation.navigate('Home');
            }}
            testID="online-leave"
          />
          <Dice
            value={shownDice(game, online.lastRoll)}
            enabled={canRoll(online)}
            color={currentColor}
            label={t('ludo.roll')}
            onRoll={() => service.move({ type: 'roll' })}
          />
          <View style={styles.spacer} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', gap: spacing.s, padding: spacing.m },
  diceRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spacer: { width: 56 },
  banner: {
    alignSelf: 'stretch',
    borderWidth: 4,
    borderRadius: 12,
    padding: spacing.s,
    backgroundColor: colors.surface,
  },
  warning: { ...typography.body, color: colors.seat.red, textAlign: 'center' },
  notice: { ...typography.heading, color: colors.primary, textAlign: 'center' },
  info: { ...typography.body, color: colors.ink, textAlign: 'center' },
});
