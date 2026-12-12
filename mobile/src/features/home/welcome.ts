/**
 * The welcome greeting on Home shows once per app launch (owner feedback, 2026-12-12: "greet the
 * player when the app opens"). Module state, so it survives Home being rebuilt during one launch.
 */
let pending = true;

/** How long the greeting stays before Home shows by itself: long enough to hear it said aloud. */
export const WELCOME_MS = 4000;

/** Whether this launch's welcome is still to be shown. */
export function isWelcomePending(): boolean {
  return pending;
}

/** Marks this launch's welcome as done (shown, or replaced by the language picker's greeting). */
export function markWelcomed(): void {
  pending = false;
}

/** For tests: the next Home shows the welcome again. */
export function resetWelcome(): void {
  pending = true;
}
