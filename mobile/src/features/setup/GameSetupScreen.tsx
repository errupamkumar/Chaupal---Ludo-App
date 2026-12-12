import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { BigButton } from '../../core/design/BigButton';
import { ChoiceCard } from '../../core/design/ChoiceCard';
import { Header } from '../../core/design/Header';
import { Screen } from '../../core/design/Screen';
import { colors, fonts, radii, sizes, spacing, typography } from '../../core/design/tokens';
import { useSpokenLine } from '../../core/voice/useVoice';
import { AVATARS, cleanName, MAX_NAME_LENGTH, type PlayMode } from '../../games/core/players';
import { newOfflineSeed } from '../../games/core/seed';
import type { Difficulty } from '../../games/ludo/ai/ludoBot';
import { SEAT_COLORS, type SeatColor } from '../../games/ludo/board/geometry';
import { offlineMatchStarted } from '../../games/ludo/match/ludoMatchSlice';
import { buildLudoSetup, type LudoVariant } from '../../games/ludo/match/presets';
import { buildSnakesSetup, SNAKES_BOARD_NAMES } from '../../games/snakes/match/presets';
import { snakesMatchStarted } from '../../games/snakes/match/snakesMatchSlice';
import { friendNamesRemembered, profileEdited } from '../profile/profileSlice';
import { nameCount, seatCount, setupSteps, type SetupStep } from './steps';
import { StepTrack } from './StepTrack';
import { useMotion } from '../../core/design/motion';

type Props = NativeStackScreenProps<RootStackParamList, 'Setup'>;

const BOARD_ICONS: Record<string, string> = { classic: '🐍', jungle: '🌴', temple: '🕉️' };
const LEVEL_ICONS: Record<Difficulty, string> = { easy: '🙂', medium: '😎', hard: '🔥' };
/** A tapped answer moves on by itself after this pause, long enough to see the tick. */
const ADVANCE_MS = 320;
const CARD_GAP = 14;
const MAX_CARD = 184;

/** A big pawn in a seat colour, for the colour question. */
function Pawn({ color }: { color: SeatColor }) {
  return (
    <View
      style={[
        styles.pawn,
        { backgroundColor: colors.seat[color], borderColor: colors.seatDark[color] },
      ]}
    >
      <View style={styles.pawnShine} />
    </View>
  );
}

/**
 * FR-06 / FR-05, owner feedback 2026-12-12: setting up a game is one simple question per screen —
 * how many players, everyone's name (every game, prefilled with last time's), colour, computer
 * level, game length or board — with big picture cards and the Next/Start button always in the
 * same place at the bottom. Tapping an answer moves on by itself; Back goes one question back.
 */
export function GameSetupScreen({ navigation, route }: Props) {
  const { game } = route.params;
  const { t } = useTranslation();
  const motion = useMotion();
  const dispatch = useAppDispatch();
  const tap = useTapSound();
  const profile = useAppSelector(state => state.profile);
  const { width } = useWindowDimensions();

  const [mode, setMode] = useState<PlayMode>(route.params.mode);
  const [variant, setVariant] = useState<LudoVariant>(route.params.variant ?? 'classic');
  const [players, setPlayers] = useState(game === 'snakes' ? 2 : 4);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [color, setColor] = useState<SeatColor>('red');
  const [board, setBoard] = useState('classic');
  const [names, setNames] = useState<string[]>(() => [
    profile.name,
    ...[0, 1, 2].map(i => profile.friendNames[i] ?? ''),
  ]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);

  const answers = { game, mode, variant, players };
  const steps = setupSteps(answers);
  const at = Math.min(index, steps.length - 1);
  const step: SetupStep = steps[at] ?? 'names';
  const last = at === steps.length - 1;
  const seats = seatCount(answers);
  const people = nameCount(answers);
  const isTeam = game === 'ludo' && variant === 'team';
  const friendAvatars = AVATARS.filter(a => a !== profile.avatar);
  const friendAvatar = (i: number) => friendAvatars[(i * 3) % friendAvatars.length] ?? '🙂';

  const cancelAdvance = () => {
    if (advance.current) {
      clearTimeout(advance.current);
      advance.current = null;
    }
  };
  useEffect(() => cancelAdvance, []);

  const forward = () => {
    cancelAdvance();
    setDirection(1);
    setIndex(i => Math.min(i + 1, steps.length - 1));
  };
  const stepBack = useCallback(() => {
    if (advance.current) {
      clearTimeout(advance.current);
      advance.current = null;
    }
    setDirection(-1);
    setIndex(i => Math.max(0, i - 1));
  }, []);

  // Android Back goes to the previous question first, then leaves.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (index > 0) {
          stepBack();
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [index, stepBack]),
  );

  const pick =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      tap();
      set(value);
      if (!last) {
        cancelAdvance();
        advance.current = setTimeout(() => {
          advance.current = null;
          setDirection(1);
          setIndex(i => i + 1);
        }, ADVANCE_MS);
      }
    };

  const start = () => {
    cancelAdvance();
    tap('turn');
    const myName = cleanName(names[0] ?? '');
    if (myName && myName !== profile.name) {
      dispatch(profileEdited({ name: myName, avatar: profile.avatar }));
    }
    const me = { name: myName, avatar: profile.avatar };
    const friends = names.slice(1).map((name, i) => ({
      name: mode === 'local' ? cleanName(name) : '',
      avatar: friendAvatar(i),
    }));
    if (mode === 'local') {
      dispatch(friendNamesRemembered(names.slice(1, seats)));
    }
    if (game === 'ludo') {
      const setup = buildLudoSetup({
        variant,
        players: seats,
        mode,
        difficulty,
        color,
        me,
        friends,
      });
      dispatch(offlineMatchStarted({ ...setup, seed: newOfflineSeed() }));
      navigation.replace('LudoGame');
    } else {
      const setup = buildSnakesSetup({ board, players, mode, me, friends });
      dispatch(snakesMatchStarted({ ...setup, seed: newOfflineSeed() }));
      navigation.replace('SnakesGame');
    }
  };

  const title =
    game === 'snakes'
      ? t('setup.titleSnakes')
      : isTeam
      ? t('setup.titleTeam')
      : mode === 'local'
      ? t('setup.titleLocal')
      : t('setup.titleComputer');
  const firstName = cleanName(names[0] ?? '') || t('setup.playerN', { number: 1 });
  const questions: Record<SetupStep, string> = {
    who: t('setup.q.who'),
    players: mode === 'computer' ? t('setup.q.computers') : t('setup.q.people'),
    names: people === 1 ? t('setup.q.myName') : t('setup.q.names'),
    color: mode === 'local' ? t('setup.q.colorOf', { name: firstName }) : t('setup.q.color'),
    level: t('setup.q.level'),
    length: t('setup.q.length'),
    board: t('setup.q.board'),
  };
  const question = questions[step];
  // The question is read out too, for players who read little.
  useSpokenLine({ text: question, delayMs: 350 }, `${at}-${step}`);

  const contentWidth = Math.min(width, 640) - 2 * spacing.m;
  const card = Math.min(MAX_CARD, Math.floor((contentWidth - CARD_GAP) / 2));
  const grid = (cards: ReactNode) => <View style={styles.grid}>{cards}</View>;

  const choices = (): ReactNode => {
    switch (step) {
      case 'who':
        return grid(
          (['computer', 'local'] as const).map(value => (
            <ChoiceCard
              key={value}
              size={card}
              icon={value === 'computer' ? '🤖' : '👨‍👩‍👧'}
              label={t(`setup.modes.${value}`)}
              hint={
                isTeam
                  ? t(
                      value === 'computer'
                        ? 'setup.whoHints.teamComputer'
                        : 'setup.whoHints.teamLocal',
                    )
                  : t(`setup.whoHints.${value}`)
              }
              selected={mode === value}
              accent={value === 'computer' ? colors.primary : colors.secondary}
              onPress={() => pick(setMode)(value)}
              testID={`who-${value}`}
            />
          )),
        );
      case 'players':
        return grid(
          [2, 3, 4].map(n => (
            <ChoiceCard
              key={n}
              size={card}
              icon={
                mode === 'computer' ? (
                  // One robot per computer player, smaller as there are more of them.
                  <Text style={[styles.robots, { fontSize: 50 - n * 8 }]}>
                    {'🤖'.repeat(n - 1)}
                  </Text>
                ) : n === 2 ? (
                  '👥'
                ) : n === 3 ? (
                  '👨‍👩‍👦'
                ) : (
                  '👨‍👩‍👧‍👦'
                )
              }
              label={
                mode === 'computer'
                  ? t(`setup.computers${n - 1}`)
                  : t('setup.peopleN', { number: n })
              }
              hint={mode === 'computer' ? t('setup.inAll', { number: n }) : undefined}
              selected={players === n}
              accent={colors.leaf}
              onPress={() => pick(setPlayers)(n)}
              testID={`players-${n}`}
            />
          )),
        );
      case 'names':
        return (
          <View style={styles.names}>
            {Array.from({ length: people }, (_, i) => {
              const placeholder =
                i === 0 && people === 1
                  ? t('setup.yourName')
                  : t('setup.playerN', { number: i + 1 });
              return (
                <View key={i} style={styles.nameRow}>
                  <Text style={styles.nameAvatar}>
                    {i === 0 ? profile.avatar : friendAvatar(i - 1)}
                  </Text>
                  <TextInput
                    value={names[i] ?? ''}
                    onChangeText={text =>
                      setNames(current => current.map((n, j) => (j === i ? text : n)))
                    }
                    placeholder={placeholder}
                    placeholderTextColor={colors.inkMuted}
                    maxLength={MAX_NAME_LENGTH}
                    style={styles.nameInput}
                    accessibilityLabel={placeholder}
                    returnKeyType={i < people - 1 ? 'next' : 'done'}
                    testID={i === 0 ? 'my-name' : `friend-name-${i - 1}`}
                  />
                </View>
              );
            })}
            {isTeam ? <Text style={styles.note}>{t('setup.teamNote')}</Text> : null}
          </View>
        );
      case 'color':
        return grid(
          SEAT_COLORS.map(c => (
            <ChoiceCard
              key={c}
              size={card}
              icon={<Pawn color={c} />}
              label={t(`colors.${c}`)}
              selected={color === c}
              accent={colors.seat[c]}
              onPress={() => pick(setColor)(c)}
              testID={`color-${c}`}
            />
          )),
        );
      case 'level':
        return grid(
          (['easy', 'medium', 'hard'] as const).map(level => (
            <ChoiceCard
              key={level}
              size={card}
              icon={LEVEL_ICONS[level]}
              label={t(`setup.levels.${level}`)}
              hint={t(`setup.levelHints.${level}`)}
              selected={difficulty === level}
              accent={colors.primary}
              onPress={() => pick(setDifficulty)(level)}
              testID={`level-${level}`}
            />
          )),
        );
      case 'length':
        return grid(
          (['classic', 'quick'] as const).map(value => (
            <ChoiceCard
              key={value}
              size={card}
              icon={value === 'classic' ? '🎲' : '⚡'}
              label={t(`setup.lengths.${value}`)}
              hint={t(`setup.lengths.${value}Hint`)}
              selected={variant === value}
              accent={colors.secondary}
              onPress={() => pick(setVariant)(value)}
              testID={`variant-${value}`}
            />
          )),
        );
      case 'board':
        return grid(
          SNAKES_BOARD_NAMES.map(b => (
            <ChoiceCard
              key={b}
              size={card}
              icon={BOARD_ICONS[b] ?? '🐍'}
              label={t(`setup.boards.${b}`)}
              selected={board === b}
              accent={colors.leaf}
              onPress={() => pick(setBoard)(b)}
              testID={`board-${b}`}
            />
          )),
        );
    }
  };

  return (
    <Screen scroll={false}>
      <View style={styles.page}>
        <Header
          title={title}
          onBack={() => (index > 0 ? stepBack() : navigation.goBack())}
          backLabel={t('common.back')}
        />
        <StepTrack
          step={at}
          total={steps.length}
          label={t('setup.stepOf', { number: at + 1, total: steps.length })}
        />
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            key={`${at}-${step}`}
            entering={motion((direction > 0 ? FadeInRight : FadeInLeft).duration(240))}
            style={styles.stepBody}
          >
            <Text style={styles.question} accessibilityRole="header" testID={`setup-step-${step}`}>
              {question}
            </Text>
            {choices()}
          </Animated.View>
        </ScrollView>
        {last ? (
          <BigButton
            icon="🎲"
            label={t('setup.start')}
            onPress={start}
            variant="leaf"
            testID="start"
          />
        ) : (
          <BigButton
            icon="👉"
            label={t('setup.next')}
            onPress={() => {
              tap();
              forward();
            }}
            variant="secondary"
            testID="setup-next"
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    padding: spacing.m,
    gap: spacing.m,
  },
  body: { flex: 1 },
  bodyContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.s },
  stepBody: { gap: spacing.l },
  question: {
    ...typography.title,
    fontSize: 27,
    lineHeight: 40,
    color: colors.ink,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: CARD_GAP,
  },
  pawn: {
    width: 54,
    height: 54,
    borderRadius: radii.round,
    borderWidth: 4,
    elevation: 3,
  },
  pawnShine: {
    position: 'absolute',
    top: 8,
    left: 10,
    width: 14,
    height: 14,
    borderRadius: radii.round,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  names: { gap: spacing.m },
  robots: { lineHeight: 60, textAlign: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  nameAvatar: { fontSize: 34, lineHeight: 44, width: 48, textAlign: 'center' },
  nameInput: {
    flex: 1,
    minHeight: sizes.minTouch + 8,
    paddingHorizontal: spacing.m,
    borderRadius: radii.m,
    borderWidth: 2.5,
    borderColor: colors.marigold,
    backgroundColor: colors.surface,
    fontFamily: fonts.semibold,
    fontSize: 19,
    color: colors.ink,
  },
  note: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
});
