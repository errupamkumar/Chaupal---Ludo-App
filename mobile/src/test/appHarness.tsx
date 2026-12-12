/**
 * Renders the whole app (store, navigation, i18n) for screen tests, with in-memory storage and a
 * do-nothing online service. Test files mock Skia-drawn parts and the online switch themselves
 * (jest.mock must sit in the test file); see src/test/README.md.
 */
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { render } from '@testing-library/react-native';
import React from 'react';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator, type RootStackParamList } from '../app/navigation';
import { createAppStore, type AppStore } from '../app/store';
import { initI18n } from '../core/i18n/i18n';
import type { LanguageCode } from '../core/i18n/languages';
import { createMemoryStore } from '../core/storage/kvStore';
import { markWelcomed, resetWelcome } from '../features/home/welcome';
import type { OnlineService } from '../features/online/onlineService';
import { OnlineServiceProvider } from '../features/online/OnlineServiceContext';
import { languageChosen } from '../features/settings/settingsSlice';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};

/** Online calls fail like a phone with no server: screens must cope. */
const offlineService = new Proxy(
  {},
  {
    get: (_, name) =>
      name === 'then' ? undefined : () => Promise.reject(new Error(`offline: ${String(name)}`)),
  },
) as unknown as OnlineService;

export interface AppHarness {
  readonly store: AppStore;
  readonly nav: ReturnType<typeof createNavigationContainerRef<RootStackParamList>>;
}

export async function renderApp(
  options: {
    language?: LanguageCode | null;
    prepare?: (store: AppStore) => void;
    /** Show the once-per-launch welcome on Home (off by default, so tests start on Home). */
    welcome?: boolean;
  } = {},
): Promise<AppHarness> {
  const language = options.language === undefined ? 'en' : options.language;
  if (options.welcome) {
    resetWelcome();
  } else {
    markWelcomed();
  }
  const store = createAppStore(createMemoryStore());
  if (language) {
    store.dispatch(languageChosen(language));
  }
  initI18n(language ?? 'en');
  options.prepare?.(store);
  const nav = createNavigationContainerRef<RootStackParamList>();
  await render(
    <Provider store={store}>
      <OnlineServiceProvider service={offlineService}>
        <SafeAreaProvider initialMetrics={METRICS}>
          <NavigationContainer ref={nav}>
            <RootNavigator />
          </NavigationContainer>
        </SafeAreaProvider>
      </OnlineServiceProvider>
    </Provider>,
  );
  return { store, nav };
}
