import { NavigationContainer } from '@react-navigation/native';
import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { initI18n } from '../core/i18n/i18n';
import { createMmkvStore } from '../core/storage/kvStore';
import { RootNavigator } from './navigation';
import { createAppStore } from './store';

const store = createAppStore(createMmkvStore());
initI18n(store.getState().settings.language ?? undefined);

export default function App() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" />
        <NavigationContainer>
          <RootNavigator />
        </NavigationContainer>
      </SafeAreaProvider>
    </Provider>
  );
}
