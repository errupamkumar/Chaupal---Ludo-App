import { act, renderHook } from '@testing-library/react-native';
import { useSpeakable } from './useVoice';
import type { VoicePrompter } from './voicePrompter';

function prompter(speakable: string[]): VoicePrompter & { stop: jest.Mock } {
  return {
    speak: jest.fn(),
    stop: jest.fn(),
    canSpeak: async language => speakable.includes(language),
    openSettings: jest.fn(),
  };
}

describe('FR-02 which languages can be read aloud', () => {
  it('lists only the languages the phone has a voice for', async () => {
    const fake = prompter(['hi', 'en']);
    const { result } = await renderHook(() => useSpeakable(['hi', 'bho', 'en'], fake));
    await act(async () => undefined);
    expect([...result.current].sort()).toEqual(['en', 'hi']);
  });

  it('shows nothing on a phone without text-to-speech and stops speech on leaving', async () => {
    const fake = prompter([]);
    const { result, unmount } = await renderHook(() => useSpeakable(['hi'], fake));
    await act(async () => undefined);
    expect(result.current.size).toBe(0);
    await act(async () => unmount());
    expect(fake.stop).toHaveBeenCalled();
  });

  it('can let a last line carry on into the next screen', async () => {
    const fake = prompter(['hi']);
    const { unmount } = await renderHook(() => useSpeakable(['hi'], fake, { keepSpeaking: true }));
    await act(async () => unmount());
    expect(fake.stop).not.toHaveBeenCalled();
  });
});
