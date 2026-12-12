import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BigButton } from '../design/BigButton';
import { colors, radii, spacing, typography } from '../design/tokens';

export interface ErrorBoundaryTexts {
  readonly title: string;
  readonly body: string;
  readonly restart: string;
}

interface Props {
  readonly children: ReactNode;
  /** Called once per caught render error (it is queued for upload). */
  readonly onError: (error: Error, info: ErrorInfo) => void;
  /** Called when the player taps "Start again", after the boundary has reset. */
  readonly onRestart: () => void;
  readonly texts: () => ErrorBoundaryTexts;
}

interface State {
  readonly failed: boolean;
}

/**
 * Catches errors while drawing a screen, so a bug shows a friendly "start again" card instead of a
 * blank screen or a crash; saved games and settings are untouched.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError(error, info);
  }

  private restart = (): void => {
    this.setState({ failed: false });
    this.props.onRestart();
  };

  override render(): ReactNode {
    if (!this.state.failed) {
      return this.props.children;
    }
    const texts = this.props.texts();
    return (
      <View style={styles.page} testID="crash-screen">
        <View style={styles.card}>
          <Text style={styles.icon}>🙈</Text>
          <Text style={styles.title} accessibilityRole="header">
            {texts.title}
          </Text>
          <Text style={styles.body}>{texts.body}</Text>
          <BigButton
            icon="🔄"
            label={texts.restart}
            onPress={this.restart}
            testID="crash-restart"
          />
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.l,
    backgroundColor: colors.background,
  },
  card: {
    gap: spacing.m,
    padding: spacing.l,
    borderRadius: radii.l,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'stretch',
  },
  icon: { fontSize: 64, lineHeight: 80, textAlign: 'center' },
  title: {
    ...typography.title,
    fontSize: 26,
    lineHeight: 36,
    color: colors.primary,
    textAlign: 'center',
  },
  body: { ...typography.body, color: colors.ink, textAlign: 'center' },
});
