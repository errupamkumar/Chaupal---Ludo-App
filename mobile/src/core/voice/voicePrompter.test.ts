import { createVoicePrompter, silentVoicePrompter } from './voicePrompter';

function fakeNative(canSpeak: (language: string) => Promise<boolean>) {
  return {
    speak: jest.fn(),
    stopSpeaking: jest.fn(),
    canSpeak: jest.fn(canSpeak),
  };
}

describe('FR-02 voice sample', () => {
  it('is silent, and says so, where there is no native voice', async () => {
    const prompter = createVoicePrompter(null);
    expect(prompter).toBe(silentVoicePrompter);
    expect(await prompter.canSpeak('hi')).toBe(false);
    expect(() => prompter.speak('नमस्ते', 'hi')).not.toThrow();
  });

  it('speaks through the phone and asks the phone only once per language', async () => {
    const native = fakeNative(async l => l !== 'bho');
    const prompter = createVoicePrompter(native);

    expect(await prompter.canSpeak('hi')).toBe(true);
    expect(await prompter.canSpeak('hi')).toBe(true);
    expect(await prompter.canSpeak('bho')).toBe(false);
    expect(native.canSpeak).toHaveBeenCalledTimes(2);

    prompter.speak('चौपाल में स्वागत है', 'hi');
    prompter.speak('   ', 'hi');
    prompter.stop();
    expect(native.speak).toHaveBeenCalledTimes(1);
    expect(native.speak).toHaveBeenCalledWith('चौपाल में स्वागत है', 'hi');
    expect(native.stopSpeaking).toHaveBeenCalled();
  });

  it('treats an engine error as "cannot speak" instead of failing', async () => {
    const native = fakeNative(() => Promise.reject(new Error('no engine')));
    expect(await createVoicePrompter(native).canSpeak('en')).toBe(false);
    const throwing = fakeNative(() => {
      throw new Error('binder died');
    });
    expect(await createVoicePrompter(throwing).canSpeak('en')).toBe(false);
  });
});
