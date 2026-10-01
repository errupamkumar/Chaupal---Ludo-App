import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import type { RootStackParamList } from '../../../app/navigation';
import { BigButton } from '../../../core/design/BigButton';
import { IconButton } from '../../../core/design/IconButton';
import { Screen } from '../../../core/design/Screen';
import { colors, spacing, typography } from '../../../core/design/tokens';
import { Dice } from '../board/Dice';
import { LudoBoard } from '../board/LudoBoard';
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

type Props = NativeStackScreenProps<RootStackParamList, 'LudoGame'>;

export function LudoGameScreen({ navigation }: Props) {
  const match = useAppSelector(state => state.ludoMatch);
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const game = match.game;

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
      navigation.replace('LudoResult');
    }
  }, [match, navigation]);

  if (!game) {
    return (
      <Screen>
        <BigButton icon="🏠" label={t('result.home')} onPress={() => navigation.navigate('Home')} />
      </Screen>
    );
  }

  // Banner (~110), dice row (~100), gaps and system bars (~110) stay visible on 5-inch phones.
  const boardSize = Math.min(width - 2 * spacing.m, height - 320);
  const currentColor = colors.seat[SEAT_COLORS[game.seats[game.current] ?? 0] ?? 'red'];
  const humanToRoll = currentController(match) === 'human' && game.phase === 'roll';
  const notice = eventMessage(match.lastEvents);
  const instruction = turnMessage(game, match.controllers, playerName);

  return (
    <Screen scroll={false}>
      <View style={styles.container}>
        <View style={[styles.banner, { borderColor: currentColor }]}>
          <Text style={styles.notice}>{notice ? t(notice.key) : ' '}</Text>
          <Text style={styles.instruction}>{t(instruction.key, instruction.params)}</Text>
        </View>
        <LudoBoard
          game={game}
          size={boardSize}
          movableTokens={movableTokensForHuman(match)}
          onTokenPress={token => dispatch(moveRequested({ type: 'move', token }))}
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
            label={t('ludo.leave')}
            onPress={() => navigation.navigate('Home')}
            testID="leave-game"
          />
          <Dice
            value={shownDice(game, match.lastRoll)}
            enabled={humanToRoll}
            color={currentColor}
            label={t('ludo.roll')}
            onRoll={() => dispatch(moveRequested({ type: 'roll' }))}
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
  notice: { ...typography.heading, color: colors.primary, textAlign: 'center' },
  instruction: { ...typography.body, color: colors.ink, textAlign: 'center' },
});
