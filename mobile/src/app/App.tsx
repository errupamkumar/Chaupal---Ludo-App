import { NavigationContainer } from '@react-navigation/native';
import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { initI18n } from '../core/i18n/i18n';
import { endpoints } from '../core/network/endpoints';
import type { SocketLike } from '../core/network/matchSocket';
import { createMmkvStore } from '../core/storage/kvStore';
import { OnlineService } from '../features/online/onlineService';
import { OnlineServiceProvider } from '../features/online/OnlineServiceContext';
import { RootNavigator } from './navigation';
import { createAppStore } from './store';

const storage = createMmkvStore();
const store = createAppStore(storage);
initI18n(store.getState().settings.language ?? undefined);

const online = new OnlineService({
  apiBaseUrl: endpoints.apiBaseUrl,
  realtimeUrl: endpoints.realtimeUrl,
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

export default function App() {
  return (
    <Provider store={store}>
      <OnlineServiceProvider service={online}>
        <SafeAreaProvider>
          <StatusBar barStyle="dark-content" />
          <NavigationContainer>
            <RootNavigator />
          </NavigationContainer>
        </SafeAreaProvider>
      </OnlineServiceProvider>
    </Provider>
  );
}
