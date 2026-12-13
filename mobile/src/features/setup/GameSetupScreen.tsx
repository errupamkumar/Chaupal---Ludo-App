import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { TFunction } from 'i18next';
import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { BigButton } from '../../core/design/BigButton';
import { Chevron } from '../../core/design/Chevron';
import { ChoiceRow } from '../../core/design/ChoiceRow';
import { Goti } from '../../core/design/Goti';
import { useMotion } from '../../core/design/motion';
import { colors, fonts, radii, sizes, spacing, typography } from '../../core/design/tokens';
import { Toran } from '../../core/design/Toran';
import { useSpokenLine } from '../../core/voice/useVoice';
import { cleanName, MAX_NAME_LENGTH, type PlayMode } from '../../games/core/players';
import type { Difficulty } from '../../games/ludo/ai/ludoBot';
import { SEAT_COLORS, type SeatColor } from '../../games/ludo/board/geometry';
import type { LudoVariant } from '../../games/ludo/match/presets';
import { SNAKES_BOARD_NAMES } from '../../games/snakes/match/presets';
import { friendNamesRemembered, lastSetupRemembered, profileEdited } from '../profile/profileSlice';
import { friendAvatar, type LastSetup } from './lastSetup';
import { launchMatch } from './launchMatch';
import { nameCount, seatCount, setupSteps, type SetupStep } from './steps';
import { StepTrack } from './StepTrack';

type Props = NativeStackScreenProps<RootStackParamList, 'Setup'>;

const BOARD_ICONS: Record<string, string> = { classic: '🐍', jungle: '🌴', temple: '🕉️' };
const LEVEL_ICONS: Record<Difficulty, string> = { easy: '🙂', medium: '😎', hard: '🔥' };
const PEOPLE_ICONS: Record<number, string> = { 2: '👥', 3: '👨‍👩‍👦', 4: '👨‍👩‍👧‍👦' };
/** A tapped answer moves on by itself after this pause, long enough to see the tick. */
export const ADVANCE_MS = 400;
const SHEET_MAX = 480;

/**
 * FR-06 / FR-05, redesign round 2: setting up a game is a pop-up card over the dimmed Home, one
 * question at a time — how many players, everyone's name (prefilled with last time's), colour,
 * computer level, game length or board — with big radio rows, a round Back and the Next/Start
 * button always in the same place. Tapping an answer moves on by itself after 400 ms.
 */
export function GameSetupScreen({ navigation, route }: Props) {
  const { game } = route.params;
  const { t, i18n } = useTranslation();
  const motion = useMotion();
  const dispatch = useAppDispatch();
  const tap = useTapSound();
  const insets = useSafeAreaInsets();
  const profile = useAppSelector(state => state.profile);
  const language = useAppSelector(state => state.settings.language);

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

  // Light status-bar icons over the dimmed evening sky.
  useFocusEffect(
    useCallback(() => {
      StatusBar.setBarStyle('light-content', true);
      return () => StatusBar.setBarStyle('dark-content', true);
    }, []),
  );
  // Android Back goes to the previous question first, then closes the pop-up.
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
    if (mode === 'local') {
      dispatch(friendNamesRemembered(names.slice(1, seats)));
    }
    const setup: LastSetup =
      game === 'ludo'
        ? { game, mode, variant, players: seats, difficulty, color }
        : { game, mode, players, board };
    dispatch(lastSetupRemembered(setup));
    const screen = launchMatch(dispatch, setup, {
      me: { name: myName, avatar: profile.avatar },
      friendNames: names.slice(1),
    });
    navigation.replace(screen);
  };

  const close = () => {
    cancelAdvance();
    tap();
    if (index > 0) {
      stepBack();
    } else {
      navigation.goBack();
    }
  };

  const firstName = cleanName(names[0] ?? '') || t('setup.playerN', { number: 1 });
  const questionIn = (tt: TFunction): string => {
    switch (step) {
      case 'who':
        return tt('setup.q.who');
      case 'players':
        return mode === 'computer' ? tt('setup.q.computers') : tt('setup.q.people');
      case 'names':
        return people === 1 ? tt('setup.q.myName') : tt('setup.q.names');
      case 'color':
        return mode === 'local' ? tt('setup.q.colorOf', { name: firstName }) : tt('setup.q.color');
      case 'level':
        return tt('setup.q.level');
      case 'length':
        return tt('setup.q.length');
      case 'board':
        return tt('setup.q.board');
    }
  };
  const question = questionIn(t);
  const howTo = t(step === 'names' ? 'setup.hintType' : 'setup.hintTap');
  // In English the Hindi question is shown too, for families who read Hindi better.
  const hint = language === 'en' ? `${questionIn(i18n.getFixedT('hi'))} · ${howTo}` : howTo;
  // The question is read out too, for players who read little.
  useSpokenLine({ text: question, delayMs: 350 }, `${at}-${step}`);

  const choices = (): ReactNode => {
    switch (step) {
      case 'who':
        return (['computer', 'local'] as const).map(value => (
          <ChoiceRow
            key={value}
            picture={value === 'computer' ? '🤖' : '👨‍👩‍👧'}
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
            onPress={() => pick(setMode)(value)}
            testID={`who-${value}`}
          />
        ));
      case 'players':
        return [2, 3, 4].map(n => (
          <ChoiceRow
            key={n}
            picture={mode === 'computer' ? '🤖'.repeat(n - 1) : PEOPLE_ICONS[n]}
            label={
              mode === 'computer' ? t(`setup.computers${n - 1}`) : t('setup.peopleN', { number: n })
            }
            hint={mode === 'computer' ? t('setup.inAll', { number: n }) : undefined}
            selected={players === n}
            onPress={() => pick(setPlayers)(n)}
            testID={`players-${n}`}
          />
        ));
      case 'names':
        return (
          <>
            {Array.from({ length: people }, (_, i) => {
              const placeholder =
                i === 0 && people === 1
                  ? t('setup.yourName')
                  : t('setup.playerN', { number: i + 1 });
              return (
                <View key={i} style={styles.nameRow}>
                  <Text style={styles.nameAvatar}>
                    {i === 0 ? profile.avatar : friendAvatar(profile.avatar, i - 1)}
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
          </>
        );
      case 'color':
        return SEAT_COLORS.map(c => (
          <ChoiceRow
            key={c}
            picture={<Goti seat={c} size={40} />}
            label={t(`colors.${c}`)}
            selected={color === c}
            onPress={() => pick(setColor)(c)}
            testID={`color-${c}`}
          />
        ));
      case 'level':
        return (['easy', 'medium', 'hard'] as const).map(level => (
          <ChoiceRow
            key={level}
            picture={LEVEL_ICONS[level]}
            label={t(`setup.levels.${level}`)}
            hint={t(`setup.levelHints.${level}`)}
            selected={difficulty === level}
            onPress={() => pick(setDifficulty)(level)}
            testID={`level-${level}`}
          />
        ));
      case 'length':
        return (['classic', 'quick'] as const).map(value => (
          <ChoiceRow
            key={value}
            picture={value === 'classic' ? '🎲' : '⚡'}
            label={t(`setup.lengths.${value}`)}
            hint={t(`setup.lengths.${value}Hint`)}
            selected={variant === value}
            onPress={() => pick(setVariant)(value)}
            testID={`variant-${value}`}
          />
        ));
      case 'board':
        return SNAKES_BOARD_NAMES.map(b => (
          <ChoiceRow
            key={b}
            picture={BOARD_ICONS[b] ?? '🐍'}
            label={t(`setup.boards.${b}`)}
            selected={board === b}
            onPress={() => pick(setBoard)(b)}
            testID={`board-${b}`}
          />
        ));
    }
  };

  return (
    <Animated.View
      entering={motion(FadeIn.duration(180))}
      style={[
        styles.dim,
        {
          paddingTop: insets.top + spacing.m,
          paddingBottom: insets.bottom + spacing.m,
        },
      ]}
    >
      <Animated.View
        entering={motion(FadeInDown.duration(250))}
        style={styles.sheet}
        accessibilityViewIsModal
      >
        <View style={styles.face}>
          <View style={styles.header}>
            <View style={styles.toran} pointerEvents="none">
              <Toran height={30} />
            </View>
            <Text style={styles.question} accessibilityRole="header" testID={`setup-step-${step}`}>
              {question}
            </Text>
            <Text style={styles.hint}>{hint}</Text>
          </View>
          <View style={styles.track}>
            <StepTrack
              step={at}
              total={steps.length}
              label={t('setup.stepOf', { number: at + 1, total: steps.length })}
            />
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.options}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View
              key={`${at}-${step}`}
              entering={motion((direction > 0 ? FadeInRight : FadeInLeft).duration(220))}
              style={styles.optionList}
              accessibilityRole={step === 'names' ? undefined : 'radiogroup'}
            >
              {choices()}
            </Animated.View>
          </ScrollView>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              onPress={close}
              style={styles.backOuter}
              testID="back"
            >
              {({ pressed }) => (
                <>
                  <View style={styles.backEdge} />
                  <View style={[styles.backFace, pressed && styles.backPressed]}>
                    <View style={styles.backArrow}>
                      <Chevron color={colors.ink} size={26} />
                    </View>
                  </View>
                </>
              )}
            </Pressable>
            {last ? (
              <BigButton
                icon="▶️"
                label={t('setup.start')}
                onPress={start}
                variant="leaf"
                style={styles.main}
                testID="start"
              />
            ) : (
              <BigButton
                icon="➡️"
                label={t('setup.next')}
                onPress={() => {
                  tap();
                  forward();
                }}
                variant="secondary"
                style={styles.main}
                testID="setup-next"
              />
            )}
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const BACK = 52;
const DEPTH = 4;

const styles = StyleSheet.create({
  dim: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: '5%',
    backgroundColor: 'rgba(43,29,20,0.7)',
  },
  sheet: {
    width: '100%',
    maxWidth: SHEET_MAX,
    maxHeight: '100%',
    alignSelf: 'center',
    borderRadius: 24,
    borderWidth: sizes.outline,
    borderColor: colors.border,
    backgroundColor: colors.backgroundDeep,
    paddingBottom: 6,
  },
  face: {
    flexShrink: 1,
    borderRadius: 21,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  header: {
    alignItems: 'center',
    paddingTop: 30,
    paddingBottom: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.primary,
  },
  toran: { position: 'absolute', top: -6, left: 0, right: 0, height: 30, overflow: 'hidden' },
  question: {
    fontFamily: fonts.extrabold,
    fontSize: 22,
    lineHeight: 30,
    color: colors.background,
    textAlign: 'center',
  },
  hint: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: colors.background,
    opacity: 0.92,
    textAlign: 'center',
  },
  track: { paddingTop: 12, paddingBottom: 2 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  options: { paddingHorizontal: 14, paddingVertical: 12 },
  optionList: { gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  nameAvatar: { fontSize: 30, lineHeight: 40, width: 44, textAlign: 'center' },
  nameInput: {
    flex: 1,
    minHeight: sizes.minTouch + 8,
    paddingHorizontal: spacing.m,
    borderRadius: radii.m,
    borderWidth: sizes.outline,
    borderColor: colors.marigold,
    backgroundColor: colors.surface,
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: colors.ink,
  },
  note: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 14,
  },
  main: { flex: 1 },
  backOuter: { width: BACK, height: BACK + DEPTH },
  backEdge: {
    position: 'absolute',
    top: DEPTH,
    left: 0,
    width: BACK,
    height: BACK,
    borderRadius: BACK / 2,
    borderWidth: sizes.outline,
    borderColor: colors.border,
    backgroundColor: colors.backgroundDeep,
  },
  backFace: {
    width: BACK,
    height: BACK,
    borderRadius: BACK / 2,
    borderWidth: sizes.outline,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPressed: { transform: [{ translateY: DEPTH - 1 }] },
  backArrow: { transform: [{ rotate: '180deg' }] },
});
