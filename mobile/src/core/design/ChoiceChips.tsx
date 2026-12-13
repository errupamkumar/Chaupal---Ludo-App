import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { withTap } from '../audio/sounds';
import { colors, fonts, radii, sizes, spacing } from './tokens';

export interface Choice<T extends string | number> {
  readonly value: T;
  readonly label: string;
  readonly icon?: string;
  /** Optional small second line, e.g. "5–8 min". */
  readonly hint?: string;
  /** A colour swatch instead of an icon (colour pickers). */
  readonly swatch?: string;
}

/**
 * A row of large selectable chips (single choice). Every chip is at least 48 dp tall and carries an
 * icon or swatch, so the choice reads without reading (NFR-Accessibility).
 */
export function ChoiceChips<T extends string | number>({
  choices,
  value,
  onChange,
  accent = colors.primary,
  testID,
}: {
  choices: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  accent?: string;
  testID?: string;
}) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" testID={testID}>
      {choices.map(choice => {
        const selected = choice.value === value;
        return (
          <Pressable
            key={String(choice.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={choice.hint ? `${choice.label}. ${choice.hint}` : choice.label}
            onPress={withTap(() => onChange(choice.value))}
            testID={testID ? `${testID}-${choice.value}` : undefined}
            style={({ pressed }) => [
              styles.chip,
              selected && { borderColor: accent, backgroundColor: `${accent}18` },
              pressed && styles.pressed,
            ]}
          >
            {choice.swatch ? (
              <View style={[styles.swatch, { backgroundColor: choice.swatch }]}>
                {selected ? <Text style={styles.tick}>✓</Text> : null}
              </View>
            ) : choice.icon ? (
              <Text style={styles.icon}>{choice.icon}</Text>
            ) : null}
            <Text style={[styles.label, selected && { color: accent }]} numberOfLines={1}>
              {choice.label}
            </Text>
            {choice.hint ? (
              <Text style={styles.hint} numberOfLines={1}>
                {choice.hint}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  chip: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 76,
    minHeight: sizes.minTouch + 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.m,
    borderWidth: 3,
    borderColor: colors.backgroundDeep,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.85 },
  icon: { fontSize: 24, lineHeight: 32 },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: radii.round,
    borderWidth: 3,
    borderColor: 'rgba(43,29,20,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  tick: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 22, color: colors.inkOnDark },
  label: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.ink },
  hint: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 16, color: colors.inkMuted },
});
