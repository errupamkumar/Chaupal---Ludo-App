import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radii, spacing } from '../../../core/design/tokens';
import { HOME } from '../engine/types';
import type { SeatColor } from './geometry';

export interface StripPlayer {
  readonly name: string;
  /** Emoji avatar: you, a computer player, a friend. */
  readonly avatar: string;
  readonly color: SeatColor;
  readonly tokens: readonly number[];
  /** Small tag under the name, e.g. the team in Team Up. */
  readonly tag?: string;
  /** Replaces the tokens-home count, e.g. the square in Snakes & Ladders. */
  readonly detail?: string;
}

/** One chip per player: avatar, name, tokens home; the player whose turn it is glows. */
export function PlayerStrip({
  players,
  current,
  turnLabel,
}: {
  players: readonly StripPlayer[];
  current: number | null;
  turnLabel: string;
}) {
  return (
    <View style={styles.strip}>
      {players.map((player, index) => {
        const color = colors.seat[player.color];
        const active = index === current;
        const home = player.tokens.filter(p => p === HOME).length;
        return (
          <View
            key={index}
            accessible
            accessibilityLabel={`${player.name}, ${
              player.detail ?? `${home}/${player.tokens.length}`
            }${active ? `, ${turnLabel}` : ''}`}
            style={[
              styles.chip,
              { borderColor: active ? color : colors.backgroundDeep },
              active && styles.active,
            ]}
          >
            <View style={[styles.avatar, { backgroundColor: color }]}>
              <Text style={styles.avatarText}>{player.avatar}</Text>
            </View>
            <View style={styles.texts}>
              <Text style={styles.name} numberOfLines={1}>
                {player.name}
              </Text>
              <Text style={styles.progress} numberOfLines={1}>
                {player.detail ?? `🏠 ${home}/${player.tokens.length}`}
                {player.tag ? `  ${player.tag}` : ''}
              </Text>
            </View>
            {active && <View style={[styles.dot, { backgroundColor: color }]} />}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s,
    justifyContent: 'center',
  },
  chip: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingVertical: 6,
    paddingHorizontal: spacing.s,
    borderRadius: radii.m,
    borderWidth: 3,
    backgroundColor: colors.surface,
  },
  active: { elevation: 5, transform: [{ scale: 1.03 }] },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20 },
  texts: { flex: 1 },
  name: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.ink },
  progress: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  dot: { width: 12, height: 12, borderRadius: radii.round },
});
