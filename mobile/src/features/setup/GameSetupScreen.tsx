import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { BigButton } from '../../core/design/BigButton';
import { ChoiceChips, type Choice } from '../../core/design/ChoiceChips';
import { Header } from '../../core/design/Header';
import { Screen } from '../../core/design/Screen';
import { Section } from '../../core/design/Section';
import { colors, fonts, radii, sizes, spacing, typography } from '../../core/design/tokens';
import { AVATARS, cleanName, MAX_NAME_LENGTH, type PlayMode } from '../../games/core/players';
import { newOfflineSeed } from '../../games/core/seed';
import type { Difficulty } from '../../games/ludo/ai/ludoBot';
import { SEAT_COLORS, type SeatColor } from '../../games/ludo/board/geometry';
import { offlineMatchStarted } from '../../games/ludo/match/ludoMatchSlice';
import { buildLudoSetup, type LudoVariant } from '../../games/ludo/match/presets';
import { buildSnakesSetup, SNAKES_BOARD_NAMES } from '../../games/snakes/match/presets';
import { snakesMatchStarted } from '../../games/snakes/match/snakesMatchSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'Setup'>;

const BOARD_ICONS: Record<string, string> = { classic: '🐍', jungle: '🌴', temple: '🕉️' };

/**
 * FR-06 / FR-05: choose how to play before a match: who plays (computer or friends on this phone),
 * how many, Ludo variant (Classic, Quick, Team Up) or Snakes & Ladders board, computer level and
 * your colour.
 */
export function GameSetupScreen({ navigation, route }: Props) {
  const { game } = route.params;
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const tap = useTapSound();
  const profile = useAppSelector(state => state.profile);

  const [mode, setMode] = useState<PlayMode>(route.params.mode);
  const [variant, setVariant] = useState<LudoVariant>(route.params.variant ?? 'classic');
  const [players, setPlayers] = useState(game === 'snakes' ? 2 : 4);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [color, setColor] = useState<SeatColor>('red');
  const [board, setBoard] = useState('classic');
  const [names, setNames] = useState<string[]>(['', '', '']);

  const isTeam = game === 'ludo' && variant === 'team';
  const seats = isTeam ? 4 : players;
  const me = { name: profile.name, avatar: profile.avatar };
  const friendAvatars = AVATARS.filter(a => a !== profile.avatar);
  const friends = names.map((name, i) => ({
    name: cleanName(name),
    avatar: friendAvatars[(i * 3) % friendAvatars.length] ?? '🙂',
  }));

  const title =
    game === 'snakes'
      ? t('setup.titleSnakes')
      : isTeam
      ? t('setup.titleTeam')
      : mode === 'local'
      ? t('setup.titleLocal')
      : t('setup.titleComputer');

  const start = () => {
    tap('turn');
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

  const choose =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      tap();
      set(value);
    };

  const modeChoices: Choice<PlayMode>[] = [
    { value: 'computer', label: t('setup.modes.computer'), icon: '🤖' },
    { value: 'local', label: t('setup.modes.local'), icon: '👨‍👩‍👧' },
  ];
  const variantChoices: Choice<LudoVariant>[] = [
    {
      value: 'classic',
      label: t('setup.variants.classic'),
      hint: t('setup.variants.classicHint'),
      icon: '🎲',
    },
    {
      value: 'quick',
      label: t('setup.variants.quick'),
      hint: t('setup.variants.quickHint'),
      icon: '⚡',
    },
    {
      value: 'team',
      label: t('setup.variants.team'),
      hint: t('setup.variants.teamHint'),
      icon: '🤝',
    },
  ];
  const playerChoices: Choice<number>[] = [2, 3, 4].map(n => ({
    value: n,
    label: String(n),
    icon: n === 2 ? '👥' : n === 3 ? '👨‍👩‍👦' : '👨‍👩‍👧‍👦',
  }));
  const levelChoices: Choice<Difficulty>[] = [
    { value: 'easy', label: t('setup.levels.easy'), icon: '🙂' },
    { value: 'medium', label: t('setup.levels.medium'), icon: '😎' },
    { value: 'hard', label: t('setup.levels.hard'), icon: '🔥' },
  ];
  const colorChoices: Choice<SeatColor>[] = SEAT_COLORS.map(c => ({
    value: c,
    label: t(`colors.${c}`),
    swatch: colors.seat[c],
  }));
  const boardChoices: Choice<string>[] = SNAKES_BOARD_NAMES.map(b => ({
    value: b,
    label: t(`setup.boards.${b}`),
    icon: BOARD_ICONS[b] ?? '🐍',
  }));

  return (
    <Screen>
      <Header title={title} onBack={() => navigation.goBack()} backLabel={t('common.back')} />

      <Section title={t('setup.who')} icon="🎮">
        <ChoiceChips choices={modeChoices} value={mode} onChange={choose(setMode)} testID="mode" />
      </Section>

      {game === 'ludo' && (
        <Section title={t('setup.gameType')} icon="🎲">
          <ChoiceChips
            choices={variantChoices}
            value={variant}
            onChange={choose(setVariant)}
            accent={colors.secondary}
            testID="variant"
          />
          {isTeam && <Text style={styles.note}>{t('setup.teamNote')}</Text>}
        </Section>
      )}

      {game === 'snakes' && (
        <Section title={t('setup.board')} icon="🗺️">
          <ChoiceChips
            choices={boardChoices}
            value={board}
            onChange={choose(setBoard)}
            accent={colors.leaf}
            testID="board"
          />
        </Section>
      )}

      {!isTeam && (
        <Section title={t('setup.players')} icon="👥">
          <ChoiceChips
            choices={playerChoices}
            value={players}
            onChange={choose(setPlayers)}
            accent={colors.leaf}
            testID="players"
          />
        </Section>
      )}

      {mode === 'computer' && game === 'ludo' && (
        <Section title={t('setup.level')} icon="🧠">
          <ChoiceChips
            choices={levelChoices}
            value={difficulty}
            onChange={choose(setDifficulty)}
            accent={colors.primary}
            testID="level"
          />
        </Section>
      )}

      {game === 'ludo' && (
        <Section title={t('setup.color')} icon="🎨">
          <ChoiceChips
            choices={colorChoices}
            value={color}
            onChange={choose(setColor)}
            accent={colors.seat[color]}
            testID="color"
          />
        </Section>
      )}

      {mode === 'local' && (
        <Animated.View entering={FadeIn} layout={LinearTransition}>
          <Section title={t('setup.names')} icon="✍️">
            {Array.from({ length: seats - 1 }, (_, i) => (
              <View key={i} style={styles.nameRow}>
                <Text style={styles.nameAvatar}>{friends[i]?.avatar}</Text>
                <TextInput
                  value={names[i]}
                  onChangeText={text =>
                    setNames(current => current.map((n, j) => (j === i ? text : n)))
                  }
                  placeholder={t('setup.playerN', { number: i + 2 })}
                  placeholderTextColor={colors.inkMuted}
                  maxLength={MAX_NAME_LENGTH}
                  style={styles.nameInput}
                  accessibilityLabel={t('setup.playerN', { number: i + 2 })}
                  testID={`friend-name-${i}`}
                />
              </View>
            ))}
          </Section>
        </Animated.View>
      )}

      <BigButton icon="▶️" label={t('setup.start')} onPress={start} variant="leaf" testID="start" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { ...typography.caption, color: colors.inkMuted },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  nameAvatar: { fontSize: 28, lineHeight: 36, width: 36, textAlign: 'center' },
  nameInput: {
    flex: 1,
    minHeight: sizes.minTouch,
    paddingHorizontal: spacing.m,
    borderRadius: radii.m,
    borderWidth: 2,
    borderColor: colors.backgroundDeep,
    backgroundColor: colors.background,
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: colors.ink,
  },
});
