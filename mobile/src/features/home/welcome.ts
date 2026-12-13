/**
 * The welcome greeting on Home shows once per app launch (owner feedback, 2026-12-12: "greet the
 * player when the app opens"). Module state, so it survives Home being rebuilt during one launch.
 */
let pending = true;

/** How long the first greeting of the day stays before Home shows by itself. */
export const WELCOME_MS = 4000;
/** How long later greetings that day stay. */
export const WELCOME_SHORT_MS = 2000;

/** The phone's date as YYYY-MM-DD (local time). */
export function dayKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 4 s on the first launch of the day, 2 s after that (redesign step 10). */
export function welcomeMs(lastWelcomeDay: string | null, today: string): number {
  return lastWelcomeDay === today ? WELCOME_SHORT_MS : WELCOME_MS;
}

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
