/**
 * Voice prompts for key actions and the language sample (FR-02, NFR-Accessibility), behind an
 * interface so the audio backend can be swapped. Milestone 1 ships the no-op implementation;
 * recorded per-language voice lines arrive in Milestone 2 (tracked in docs/PROGRESS.md).
 */
export interface VoicePrompter {
  speak(text: string, language: string): void;
}

export const silentVoicePrompter: VoicePrompter = {
  speak: () => undefined,
};
