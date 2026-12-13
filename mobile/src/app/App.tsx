import { NavigationContainer } from '@react-navigation/native';
import React, { useEffect } from 'react';
import { AppState, Platform, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { useBackgroundMusic, useSoundSetting } from '../core/audio/useAudio';
import {
  installGlobalErrorHandler,
  queueCrashes,
  reportFor,
  uploadCrashReports,
  type DeviceInfo,
} from '../core/crash/crashReports';
import { ErrorBoundary } from '../core/crash/ErrorBoundary';
import { initI18n } from '../core/i18n/i18n';
import NativeChaupal from '../core/native/NativeChaupal';
import { endpointsFor, ONLINE_AVAILABLE } from '../core/network/endpoints';
import type { SocketLike } from '../core/network/matchSocket';
import { createMmkvStore } from '../core/storage/kvStore';
import { OnlineService } from '../features/online/onlineService';
import { OnlineServiceProvider } from '../features/online/OnlineServiceContext';
import { useAppSelector } from './hooks';
import { RootNavigator } from './navigation';
import { createAppStore } from './store';

const storage = createMmkvStore();
const store = createAppStore(storage);
const i18n = initI18n(store.getState().settings.language ?? undefined);

function deviceInfo(): DeviceInfo {
  try {
    const constants = NativeChaupal?.getConstants();
    return {
      appVersion: constants?.appVersion ?? 'dev',
      osVersion: constants?.osVersion ?? String(Platform.Version),
      device: constants?.device ?? 'unknown',
    };
  } catch {
    return { appVersion: 'dev', osVersion: String(Platform.Version), device: 'unknown' };
  }
}

// Every uncaught JavaScript error is queued for upload (NFR-Reliability).
installGlobalErrorHandler(
  (globalThis as { ErrorUtils?: Parameters<typeof installGlobalErrorHandler>[0] }).ErrorUtils,
  storage,
  deviceInfo,
);

/** The first screen is up: the launch logo behind the app is no longer needed. */
function hideLaunchLogo() {
  try {
    NativeChaupal?.appReady();
  } catch {
    // An older native build without appReady keeps the logo behind opaque screens: harmless.
  }
}

/** The server to use now: the one chosen in Settings, else the app's default. */
const currentEndpoints = () => endpointsFor(store.getState().settings.serverUrl);

const online = new OnlineService({
  endpoints: currentEndpoints,
  storage,
  dispatch: store.dispatch,
  getState: () => store.getState().online,
  // React Native's WebSocket accepts headers as a third argument on Android.
  socketFactory: (url, token) =>
    new (WebSocket as unknown as new (
      url: string,
      protocols: string[] | null,
      options: { headers: Record<string, string> },
    ) => SocketLike)(url, null, { headers: { Authorization: `Bearer ${token}` } }),
});

function sendCrashReports(): void {
  if (!ONLINE_AVAILABLE) {
    return; // offline-only build: reports stay on the phone (Play Console still sees crashes)
  }
  uploadCrashReports({
    storage,
    apiBaseUrl: currentEndpoints().apiBaseUrl,
    takeNativeReports: () => NativeChaupal?.takeCrashReports() ?? Promise.resolve('[]'),
  }).catch(() => undefined);
}

/** App-wide behaviour that needs the store: music, crash upload, profile on leaderboards. */
function AppShell() {
  useBackgroundMusic();
  useSoundSetting();
  const name = useAppSelector(state => state.profile.name);
  const avatar = useAppSelector(state => state.profile.avatar);

  useEffect(() => {
    sendCrashReports();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        sendCrashReports();
      }
    });
    return () => subscription.remove();
  }, []);

  // The name shown on leaderboards follows the profile (best effort; offline is fine). An
  // offline-only build never sends it anywhere.
  useEffect(() => {
    if (ONLINE_AVAILABLE && name) {
      online.saveProfile({ name, avatar }).catch(() => undefined);
    }
  }, [name, avatar]);

  return (
    <NavigationContainer onReady={hideLaunchLogo}>
      <RootNavigator />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <OnlineServiceProvider service={online}>
        <SafeAreaProvider>
          <StatusBar barStyle="dark-content" />
          <ErrorBoundary
            onError={error =>
              queueCrashes(storage, [reportFor(error, 'render', false, deviceInfo(), Date.now())])
            }
            onRestart={() => online.leave()}
            texts={() => ({
              title: i18n.t('crash.title'),
              body: i18n.t('crash.body'),
              restart: i18n.t('crash.restart'),
            })}
          >
            <AppShell />
          </ErrorBoundary>
        </SafeAreaProvider>
      </OnlineServiceProvider>
    </Provider>
  );
}
