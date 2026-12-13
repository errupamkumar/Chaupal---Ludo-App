import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { RootStackParamList } from '../../app/navigation';
import { useTapSound } from '../../core/audio/useAudio';
import { BigButton } from '../../core/design/BigButton';
import { ChoiceChips } from '../../core/design/ChoiceChips';
import { Header } from '../../core/design/Header';
import { IconButton } from '../../core/design/IconButton';
import { useMotion } from '../../core/design/motion';
import { Screen } from '../../core/design/Screen';
import { colors, fonts, radii, spacing, typography } from '../../core/design/tokens';
import { HELP_GAMES, RULE_CARDS, type HelpGame } from './rules';

type Props = NativeStackScreenProps<RootStackParamList, 'HowToPlay'>;

/** The dotted parchment behind each card's picture (plain views, no image). */
const DOT_ROWS = 7;
const DOT_COLUMNS = 13;

function Dots() {
  return (
    <View style={styles.dots} pointerEvents="none">
      {Array.from({ length: DOT_ROWS }, (_, row) => (
        <View key={row} style={styles.dotRow}>
          {Array.from({ length: DOT_COLUMNS }, (__, column) => (
            <View key={column} style={styles.dot} />
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * How to play (P1-1, redesign step 12): the rules as picture cards, one idea per card, shown one at
 * a time for players who have never played on a phone. Round ◀ ▶ buttons move between cards, dots
 * show where you are, and the last card offers a practice game against the computer. No
 * read-aloud: the owner removed spoken words from the app (2026-12-13).
 */
export function HowToPlayScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const motion = useMotion();
  const tap = useTapSound();
  const [game, setGame] = useState<HelpGame>(route.params?.game ?? 'ludo');
  const [index, setIndex] = useState(0);
  const cards = RULE_CARDS[game];
  const card = cards[Math.min(index, cards.length - 1)] ?? cards[0];
  const last = index >= cards.length - 1;
  if (!card) {
    return null;
  }
  const title = t(`help.${game}.${card.key}.title`);
  const body = t(`help.${game}.${card.key}.body`);
  const step = t('help.step', { n: index + 1, total: cards.length });

  const move = (by: number) => {
    tap();
    setIndex(i => Math.max(0, Math.min(cards.length - 1, i + by)));
  };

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
          setIndex(0);
        }}
        accent={colors.secondary}
        testID="help-game"
      />

      <Animated.View key={`${game}-${card.key}`} entering={motion(FadeIn.duration(220))}>
        <View
          style={styles.card}
          accessible
          accessibilityRole="text"
          accessibilityLabel={`${step}. ${title}. ${body}`}
          testID={`rule-${card.key}`}
        >
          <View style={styles.picture}>
            <Dots />
            <Text style={styles.icon}>{card.icon}</Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{step}</Text>
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          {last && game === 'ludo' ? (
            <View style={styles.tip}>
              <Text style={styles.tipIcon}>👨‍👩‍👧</Text>
              <Text style={styles.tipText}>{t('help.passTip')}</Text>
            </View>
          ) : null}
        </View>
      </Animated.View>

      <View style={styles.progress} importantForAccessibility="no-hide-descendants">
        {cards.map((c, i) => (
          <View key={c.key} style={[styles.pip, i === index && styles.pipNow]} />
        ))}
      </View>

      <View style={styles.nav}>
        {index > 0 ? (
          <IconButton
            icon="◀️"
            label={t('help.prev')}
            onPress={() => move(-1)}
            testID="help-prev"
          />
        ) : (
          <View style={styles.navSpace} />
        )}
        {last ? (
          <BigButton
            icon="👴"
            label={t('help.practise')}
            variant="leaf"
            style={styles.practise}
            onPress={() => {
              tap('turn');
              navigation.replace('Setup', { game, mode: 'computer' });
            }}
            testID="help-play"
          />
        ) : (
          <IconButton
            icon="▶️"
            label={t('help.next')}
            onPress={() => move(1)}
            testID="help-next"
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.s,
    padding: spacing.m,
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  picture: {
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.m,
    backgroundColor: '#FFF1D6',
    overflow: 'hidden',
  },
  dots: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-evenly',
  },
  dotRow: { flexDirection: 'row', justifyContent: 'space-evenly' },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(244,163,0,0.28)' },
  icon: { fontSize: 76, lineHeight: 96, textAlign: 'center' },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.s,
    paddingVertical: 2,
    borderRadius: radii.round,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.marigold,
  },
  badgeText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, color: colors.ink },
  title: { ...typography.heading, fontSize: 20, lineHeight: 28, color: colors.ink },
  body: { ...typography.body, fontSize: 16, lineHeight: 24, color: colors.inkMuted },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    padding: spacing.s,
    borderRadius: radii.m,
    backgroundColor: colors.backgroundDeep,
  },
  tipIcon: { fontSize: 24, lineHeight: 32 },
  tipText: { ...typography.body, fontSize: 14, lineHeight: 21, color: colors.ink, flex: 1 },
  progress: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  pip: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.diceEdge },
  pipNow: {
    width: 26,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.marigold,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
  navSpace: { width: 56 },
  practise: { flex: 1 },
});
