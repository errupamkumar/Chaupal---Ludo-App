import React, { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Toran } from './Toran';
import { colors, spacing } from './tokens';

/** Standard screen frame: safe area, parchment background, optional festive toran on top. */
export function Screen({
  children,
  scroll = true,
  toran = false,
}: {
  children: ReactNode;
  scroll?: boolean;
  toran?: boolean;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      {toran && (
        <View style={styles.toran}>
          <Toran />
        </View>
      )}
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  toran: { marginBottom: -spacing.s },
  content: { padding: spacing.m, gap: spacing.m },
});
