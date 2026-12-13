import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { withTap } from '../audio/sounds';
import { colors, fonts, radii, sizes, spacing, typography } from './tokens';

export interface ChoiceRowProps {
  readonly label: string;
  /** A short second line under the label. */
  readonly hint?: string;
  /** The picture on the right: emoji text or a small drawing. */
  readonly picture?: ReactNode;
  readonly selected: boolean;
  readonly onPress: () => void;
  readonly testID?: string;
}

/**
 * One answer in the setup pop-up (redesign round 2): a 64 dp radio row with an ink outline and a
 * light 3D edge, the radio circle on the left and a picture on the right. The chosen row turns
 * marigold and its circle shows a green tick, so the choice reads at a glance without words.
 */
export function ChoiceRow({ label, hint, picture, selected, onPress, testID }: ChoiceRowProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={hint ? `${label}. ${hint}` : label}
      onPress={withTap(onPress)}
      testID={testID}
      style={styles.outer}
    >
      {({ pressed }) => (
        <>
          <View style={styles.edge} />
          <View style={[styles.row, selected && styles.rowSelected, pressed && styles.rowPressed]}>
            <View style={[styles.radio, selected && styles.radioSelected]}>
              {selected ? <View style={styles.tick} /> : null}
            </View>
            <View style={styles.texts}>
              <Text style={styles.label}>{label}</Text>
              {hint ? (
                <Text style={[styles.hint, selected && styles.hintSelected]}>{hint}</Text>
              ) : null}
            </View>
            {typeof picture === 'string' ? (
              <Text style={styles.picture}>{picture}</Text>
            ) : (
              picture ?? null
            )}
          </View>
        </>
      )}
    </Pressable>
  );
}

const DEPTH = 4;

const styles = StyleSheet.create({
  outer: { paddingBottom: DEPTH },
  edge: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: DEPTH,
    bottom: 0,
    borderRadius: radii.m,
    borderWidth: sizes.outline,
    borderColor: colors.border,
    backgroundColor: colors.backgroundDeep,
  },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: spacing.s,
    paddingHorizontal: 12,
    borderRadius: radii.m,
    borderWidth: sizes.outline,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowSelected: { backgroundColor: colors.marigold },
  rowPressed: { transform: [{ translateY: DEPTH - 1 }] },
  radio: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 3,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { backgroundColor: colors.leaf },
  // A drawn tick (two borders of a rotated box), so no font is needed for "✓".
  tick: {
    width: 7,
    height: 13,
    marginTop: -3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 3,
    borderRightWidth: 3,
    transform: [{ rotate: '45deg' }],
  },
  texts: { flex: 1 },
  label: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.ink },
  hint: { ...typography.small, fontSize: 12.5, lineHeight: 17, color: colors.inkMuted },
  hintSelected: { color: colors.ink },
  picture: { fontSize: 22, lineHeight: 30 },
});
