import { useNavigation, usePreventRemove, type NavigationAction } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTapSound } from '../../core/audio/useAudio';
import { ConfirmDialog } from '../../core/design/ConfirmDialog';

export interface LeaveGuard {
  /** Render this inside the game screen. */
  readonly dialog: React.ReactElement;
  /** True while the question is on screen: the computer waits instead of playing. */
  readonly paused: boolean;
}

/**
 * P1-2: asks "Leave this game?" before a game in progress is closed, whether by the phone's Back
 * button, the 🏠 button or any other navigation away. The game is saved either way, so the answer
 * only decides whether to stay on the table now.
 */
export function useLeaveGuard(active: boolean): LeaveGuard {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const tap = useTapSound();
  const [asked, setAsked] = useState<NavigationAction | null>(null);
  const [leaving, setLeaving] = useState<NavigationAction | null>(null);

  usePreventRemove(active && leaving === null, ({ data }) => setAsked(data.action));

  // Replay the navigation only after the guard is off, or it would be stopped again.
  useEffect(() => {
    if (leaving) {
      navigation.dispatch(leaving);
    }
  }, [leaving, navigation]);

  const dialog = (
    <ConfirmDialog
      visible={asked !== null}
      icon="🎲"
      title={t('leave.title')}
      message={t('leave.body')}
      stayIcon="▶️"
      stayLabel={t('leave.stay')}
      onStay={() => {
        tap();
        setAsked(null);
      }}
      leaveIcon="🏠"
      leaveLabel={t('leave.go')}
      onLeave={() => {
        tap();
        setLeaving(asked);
        setAsked(null);
      }}
      testID="leave-dialog"
    />
  );
  return { dialog, paused: asked !== null };
}
