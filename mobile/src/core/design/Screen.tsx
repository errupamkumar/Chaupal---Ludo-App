import React, { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Toran } from './Toran';
import { colors, spacing } from './tokens';

/** Widest a scrolling screen's content grows (tablets, split screen). */
export const CONTENT_MAX_WIDTH = 640;

/** Standard screen frame: safe area, parchment background, optional festive toran on top. */
export function Screen({
  children,
  scroll = true,
  toran = false,
  background,
}: {
  children: ReactNode;
  scroll?: boolean;
  toran?: boolean;
  background?: string;
}) {
  return (
    <SafeAreaView style={[styles.safe, background ? { backgroundColor: background } : null]}>
      {toran && (
        <View style={[styles.toran, { backgroundColor: background ?? colors.background }]}>
          <Toran />
        </View>
      )}
      {scroll ? (
        // Taps on buttons work while the keyboard is open (no tap spent just closing it).
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  toran: { marginBottom: -spacing.s, zIndex: 1, elevation: 2 },
  // On tablets the content keeps a phone-like reading width instead of stretching edge to edge.
  content: {
    padding: spacing.m,
    gap: spacing.m,
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
});
