import {
  initialSettings,
  languageChosen,
  normaliseServerUrl,
  restoreSettings,
  serverUrlChosen,
  settingsReducer,
  settingToggled,
  themeChosen,
} from './settingsSlice';

describe('FR-02 player settings', () => {
  it('toggles sound, music, vibration and voice and picks a language and board theme', () => {
    expect(initialSettings.voice).toBe(true);
    let settings = settingsReducer(initialSettings, settingToggled('sound'));
    settings = settingsReducer(settings, settingToggled('haptics'));
    settings = settingsReducer(settings, settingToggled('voice'));
    settings = settingsReducer(settings, languageChosen('hi'));
    settings = settingsReducer(settings, themeChosen('royal'));
    expect(settings).toMatchObject({
      sound: false,
      music: true,
      haptics: false,
      voice: false,
      language: 'hi',
      theme: 'royal',
    });
  });

  it.each([
    ['192.168.1.5:8080', 'http://192.168.1.5:8080'],
    ['  HTTPS://Game.Example.com/ ', 'https://game.example.com'],
    ['http://10.0.2.2', 'http://10.0.2.2'],
    ['', null],
    ['ftp://x.y', null],
    ['http://host:99999', null],
    ['http://host/path', null],
    ['not a url', null],
  ])('normalises the server address %p', (raw, expected) => {
    expect(normaliseServerUrl(raw)).toBe(expected);
  });

  it('stores a normalised server address or clears it', () => {
    let settings = settingsReducer(initialSettings, serverUrlChosen('192.168.0.9:8080'));
    expect(settings.serverUrl).toBe('http://192.168.0.9:8080');
    settings = settingsReducer(settings, serverUrlChosen(null));
    expect(settings.serverUrl).toBeNull();
  });

  it('restores saved settings and defaults damaged fields', () => {
    expect(
      restoreSettings({
        language: 'bho',
        sound: false,
        music: 'yes',
        haptics: false,
        voice: false,
        theme: 'festive',
        serverUrl: 'http://10.0.0.2:8080',
      }),
    ).toEqual({
      language: 'bho',
      sound: false,
      music: true,
      haptics: false,
      voice: false,
      theme: 'festive',
      serverUrl: 'http://10.0.0.2:8080',
    });
    expect(restoreSettings({ language: 'xx', theme: 'neon', serverUrl: 5 })).toEqual(
      initialSettings,
    );
    expect(restoreSettings(null)).toEqual(initialSettings);
    // Settings saved before the voice setting existed keep voice on.
    expect(restoreSettings({ language: 'hi', sound: true }).voice).toBe(true);
  });
});
