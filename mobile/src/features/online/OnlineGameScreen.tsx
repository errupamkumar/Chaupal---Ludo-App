import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useEventSounds, useEventVibration, useTapSound } from '../../core/audio/useAudio';
import { BigButton } from '../../core/design/BigButton';
import { Confetti } from '../../core/design/Confetti';
import { Screen } from '../../core/design/Screen';
import { BOARD_LOOKS, colors, radii, spacing, typography } from '../../core/design/tokens';
import { SEAT_COLORS } from '../../games/ludo/board/geometry';
import { ludoCues } from '../../games/ludo/match/cues';
import { hapticFor } from '../../games/ludo/match/feedback';
import { TIMING } from '../../games/ludo/match/presets';
import { eventMessage, shownDice } from '../../games/ludo/match/status';
import { cornerOf, LudoTable } from '../../games/ludo/screens/LudoTable';
import { animationMs } from '../../games/snakes/board/geometry';
import { snakesCues, snakesHaptic } from '../../games/snakes/match/cues';
import { SNAKES_TIMING } from '../../games/snakes/match/presets';
import { snakesNotice } from '../../games/snakes/match/snakesMatchSlice';
import { SnakesTable } from '../../games/snakes/screens/SnakesTable';
import { canRoll, myMovableTokens, myTurn, type OnlineState } from './onlineSlice';
import { useOnlineService } from './OnlineServiceContext';
import { cornerAnchor, ReactionBubbles, ReactionButton } from './Reactions';
import { useMotion } from '../../core/design/motion';

type Props = NativeStackScreenProps<RootStackParamList, 'OnlineGame'>;

/** Seats in finishing order, from the gameOver event of the final update. */
export function finalRanking(online: OnlineState): readonly number[] {
  const events = online.gameId === 'snakes' ? online.snakesEvents : online.lastEvents;
  for (const event of events) {
    if (event.type === 'gameOver') {
      return event.ranking;
    }
  }
  return [];
}

/** Where a Snakes & Ladders reaction bubble sits: seats 0–1 on the left, 2–3 on the right. */
function snakesAnchor(seat: number) {
  const top = 8 + (seat % 2) * 56;
  return seat < 2 ? { top, left: 8 } : { top, right: 8 };
}

/** FR-07: an online match. The server decides everything; this screen shows and asks. */
export function OnlineGameScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const tap = useTapSound();
  const service = useOnlineService();
  const online = useAppSelector(state => state.online);
  const profile = useAppSelector(state => state.profile);
  const theme = useAppSelector(state => state.settings.theme);
  const look = BOARD_LOOKS[theme];
  const snakes = online.gameId === 'snakes';
  const game = online.game;
  const movable = myMovableTokens(online);

  useEventSounds(
    useMemo(
      () => (snakes ? snakesCues(online.snakesEvents) : ludoCues(online.lastEvents)),
      [snakes, online.snakesEvents, online.lastEvents],
    ),
  );
  useEventVibration(
    snakes ? snakesHaptic(online.snakesEvents) : hapticFor(online.lastEvents),
    snakes ? online.snakesEvents : online.lastEvents,
  );

  // Like offline play: with a single token to move, play it automatically. Keyed on the update's
  // seq so the timer starts once per update (the service also sends at most one move per seq).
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

  const over = online.phase === 'over';
  const ranking = finalRanking(online);
  const teams = game?.config.teams === true;
  const winners = ranking.slice(0, teams ? 2 : 1);
  const youWon = online.you !== null && winners.includes(online.you);
  useEffect(() => {
    if (over) {
      tap(youWon ? 'win' : 'lose');
    }
  }, [over, youWon, tap]);

  const seat = (s: number) => online.seats[s];
  const name = (s: number): string => {
    if (s === online.you) {
      return profile.name || t('ludo.you');
    }
    const shown = seat(s);
    if (shown?.name) {
      return shown.name;
    }
    return shown?.bot ? t('quick.computerTag') : t('ludo.playerN', { number: s + 1 });
  };
  const tagOf = (s: number): string | undefined => {
    const shown = seat(s);
    if (shown?.bot) {
      return '🤖';
    }
    if (shown?.left) {
      return `🚪 ${t('online2.left')}`;
    }
    return shown && !shown.connected ? `📶 ${t('online2.away')}` : undefined;
  };

  const leave = () => {
    service.leave();
    navigation.popTo('Home');
  };
  const playAgain = () => {
    tap();
    const preset = online.queuePreset;
    service.leave();
    if (preset) {
      service
        .quickMatch(preset, { name: profile.name, avatar: profile.avatar })
        .catch(() => undefined);
      navigation.replace('QuickMatch');
    } else {
      navigation.replace('OnlineLobby');
    }
  };

  const currentSeat = (snakes ? online.snakes?.current : game?.current) ?? 0;
  const instruction = over
    ? t('result.title')
    : myTurn(online)
    ? canRoll(online)
      ? t('ludo.yourTurn')
      : t('ludo.pickToken')
    : t('ludo.waiting', { name: name(currentSeat) });
  const warning = online.connection === 'reconnecting' ? t('online.reconnecting') : null;
  const reaction = <ReactionButton onSend={emote => service.react(emote)} />;

  let table: React.ReactNode = null;
  if (snakes && online.snakes) {
    const state = online.snakes;
    const settle = animationMs(online.snakesEvents, SNAKES_TIMING.stepMs, SNAKES_TIMING.jumpMs);
    const notice = snakesNotice(online.snakesEvents);
    const mover = online.snakesEvents.find(e => e.type === 'rolled')?.player;
    table = (
      <SnakesTable
        config={state.config}
        positions={state.positions}
        players={state.positions.map((square, s) => ({
          name: name(s),
          avatar: seat(s)?.avatar ?? '🙂',
          color: SEAT_COLORS[s] ?? 'red',
          square,
          tag: tagOf(s),
        }))}
        current={over ? null : state.current}
        lastEvents={online.snakesEvents}
        look={look}
        dice={{
          value: online.lastRoll?.value ?? null,
          rollKey: online.lastRoll ? online.seq : null,
          enabled: canRoll(online),
          color: colors.seat[SEAT_COLORS[state.current] ?? 'red'],
          label: t('ludo.roll'),
          onRoll: () => service.move({ type: 'roll' }),
        }}
        notice={notice ? `${mover !== undefined ? `${name(mover)}: ` : ''}${t(notice)}` : null}
        noticeKey={online.seq}
        noticeDelayMs={Math.max(0, settle - 300)}
        instruction={instruction}
        warning={warning}
        labels={{
          leave: t('ludo.leave'),
          sound: t('settings.sound'),
          turn: t('ludo.turn'),
          start: t('snakes.start'),
        }}
        onLeave={leave}
        extraAction={reaction}
        overlay={
          <ReactionBubbles reactions={online.reactions} anchorOf={snakesAnchor} nameOf={name} />
        }
      />
    );
  } else if (game) {
    const viewerSeat = game.seats[online.you ?? 0] ?? 0;
    const currentColor = colors.seat[SEAT_COLORS[game.seats[game.current] ?? 0] ?? 'red'];
    const notice = eventMessage(online.lastEvents);
    table = (
      <LudoTable
        players={game.tokens.map((tokens, s) => ({
          name: name(s),
          avatar: seat(s)?.avatar ?? '🙂',
          color: SEAT_COLORS[game.seats[s] ?? 0] ?? 'red',
          seat: game.seats[s] ?? 0,
          tokens,
          tag: tagOf(s),
        }))}
        current={over ? null : game.current}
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
          viewerSeat,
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
        notice={notice ? t(notice.key) : null}
        noticeKey={online.seq}
        instruction={instruction}
        warning={warning}
        leaveLabel={t('ludo.leave')}
        soundLabel={t('settings.sound')}
        onLeave={leave}
        accent={currentColor}
        table={look.table}
        extraAction={reaction}
        overlay={
          <ReactionBubbles
            reactions={online.reactions}
            anchorOf={s => cornerAnchor(cornerOf(game.seats[s] ?? 0, viewerSeat))}
            nameOf={name}
          />
        }
      />
    );
  }

  if (!table) {
    return (
      <Screen>
        <Text style={styles.info}>{t('online.connecting')}</Text>
      </Screen>
    );
  }

  let headline = t('result.title');
  if (online.outcome === 'COMPLETED' && winners.length > 0) {
    if (youWon) {
      headline = teams ? t('result.yourTeamWon') : t('result.youWon');
    } else {
      headline = t('result.otherWon', { name: winners.map(name).join(' & ') });
    }
  }

  return (
    <View style={styles.fill}>
      {table}
      {over && (
        <View style={styles.resultLayer}>
          <Animated.View
            entering={motion(FadeInUp.springify().damping(14))}
            style={styles.resultCard}
          >
            <Text style={styles.resultIcon}>{youWon ? '🏆' : '🎲'}</Text>
            <Text style={styles.resultTitle} accessibilityRole="header" testID="online-result">
              {headline}
            </Text>
            {online.outcome === 'COMPLETED' ? (
              <Text style={styles.resultNote}>💰 {t('online2.coinsEarned')}</Text>
            ) : null}
            <BigButton
              icon="🔁"
              label={t('online2.again')}
              onPress={playAgain}
              testID="online-again"
            />
            <BigButton icon="🏠" label={t('result.home')} variant="plain" onPress={leave} />
          </Animated.View>
        </View>
      )}
      {over && youWon && <Confetti />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  info: { ...typography.body, color: colors.ink, textAlign: 'center' },
  resultLayer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    padding: spacing.m,
    backgroundColor: 'rgba(43,29,20,0.35)',
  },
  resultCard: {
    gap: spacing.s,
    padding: spacing.m,
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  resultIcon: { fontSize: 52, lineHeight: 66, textAlign: 'center' },
  resultTitle: {
    ...typography.title,
    fontSize: 26,
    lineHeight: 36,
    color: colors.primary,
    textAlign: 'center',
  },
  resultNote: { ...typography.body, color: colors.leaf, textAlign: 'center' },
});
