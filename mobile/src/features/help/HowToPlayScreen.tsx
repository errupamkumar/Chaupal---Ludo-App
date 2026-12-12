import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useAppSelector } from '../../app/hooks';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { BigButton } from '../../core/design/BigButton';
import { ChoiceChips } from '../../core/design/ChoiceChips';
import { Header } from '../../core/design/Header';
import { Screen } from '../../core/design/Screen';
import { colors, fonts, radii, spacing, typography } from '../../core/design/tokens';
import { useSpeakable } from '../../core/voice/useVoice';
import { voice } from '../../core/voice/voicePrompter';
import { HELP_GAMES, RULE_CARDS, type HelpGame } from './rules';
import { useMotion } from '../../core/design/motion';

type Props = NativeStackScreenProps<RootStackParamList, 'HowToPlay'>;

/** Medallion colours cycle through the four seat colours, like the board. */
const MEDALLIONS = [colors.seat.red, colors.seat.green, colors.seat.yellow, colors.seat.blue];

/**
 * How to play (P1-1): the rules as short picture cards, one idea per card, for players who have
 * never played on a phone. Where the phone has a voice for the language, tapping a card reads it
 * aloud (for players who find reading hard). Ends with a button straight into a computer game.
 */
export function HowToPlayScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const tap = useTapSound();
  const [game, setGame] = useState<HelpGame>(route.params?.game ?? 'ludo');
  const cards = RULE_CARDS[game];
  const language = useAppSelector(state => state.settings.language) ?? 'en';
  const canRead = useSpeakable([language]).has(language);

  return (
    <Screen>
      <Header
        title={t('help.title')}
        onBack={() => navigation.goBack()}
        backLabel={t('common.back')}
      />

      <ChoiceChips
        choices={HELP_GAMES.map(g => ({
          value: g,
          label: t(`help.${g}.name`),
          icon: g === 'ludo' ? '🎲' : '🐍',
        }))}
        value={game}
        onChange={g => {
          tap();
          setGame(g);
        }}
        accent={colors.secondary}
        testID="help-game"
      />

      {canRead ? <Text style={styles.listenHint}>{t('help.listenHint')}</Text> : null}

      {cards.map((card, index) => {
        const title = t(`help.${game}.${card.key}.title`);
        const body = t(`help.${game}.${card.key}.body`);
        return (
          <Animated.View
            key={`${game}-${card.key}`}
            entering={motion(
              FadeInDown.delay(index * 60)
                .springify()
                .damping(16),
            )}
          >
            <Pressable
              disabled={!canRead}
              onPress={() => voice.speak(`${title}. ${body}`, language)}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              accessibilityRole={canRead ? 'button' : 'text'}
              accessibilityLabel={`${index + 1}. ${title}. ${body}`}
              testID={`rule-${card.key}`}
            >
              <View
                style={[
                  styles.medallion,
                  { backgroundColor: MEDALLIONS[index % MEDALLIONS.length] },
                ]}
              >
                <Text style={styles.icon}>{card.icon}</Text>
                <View style={styles.number}>
                  <Text style={styles.numberText}>{index + 1}</Text>
                </View>
              </View>
              <View style={styles.texts}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.body}>{body}</Text>
              </View>
              {canRead ? <Text style={styles.speaker}>🔊</Text> : null}
            </Pressable>
          </Animated.View>
        );
      })}

      <View style={styles.tip}>
        <Text style={styles.tipIcon}>👨‍👩‍👧</Text>
        <Text style={styles.tipText}>{t('help.passTip')}</Text>
      </View>

      <BigButton
        icon="▶️"
        label={t('help.play')}
        variant="leaf"
        onPress={() => {
          tap('turn');
          navigation.replace('Setup', { game, mode: 'computer' });
        }}
        testID="help-play"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    padding: spacing.m,
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  medallion: {
    width: 64,
    height: 64,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.surface,
    elevation: 2,
  },
  icon: { fontSize: 30, lineHeight: 40 },
  number: {
    position: 'absolute',
    bottom: -6,
    right: -6,
    minWidth: 26,
    height: 26,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  numberText: {
    fontFamily: fonts.extrabold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkOnDark,
  },
  pressed: { transform: [{ scale: 0.98 }], backgroundColor: colors.backgroundDeep },
  speaker: { fontSize: 20, alignSelf: 'flex-start' },
  listenHint: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  texts: { flex: 1, gap: 2 },
  title: { ...typography.heading, fontSize: 18, lineHeight: 26, color: colors.primary },
  body: { ...typography.body, fontSize: 16, lineHeight: 24, color: colors.ink },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    padding: spacing.m,
    borderRadius: radii.l,
    backgroundColor: colors.backgroundDeep,
  },
  tipIcon: { fontSize: 26 },
  tipText: { ...typography.body, fontSize: 15, lineHeight: 22, color: colors.ink, flex: 1 },
});
