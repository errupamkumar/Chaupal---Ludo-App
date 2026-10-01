import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useEffect } from 'react';
import { setLanguage } from '../core/i18n/i18n';
import { HomeScreen } from '../features/home/HomeScreen';
import { OnlineGameScreen } from '../features/online/OnlineGameScreen';
import { OnlineLobbyScreen } from '../features/online/OnlineLobbyScreen';
import { LanguagePickerScreen } from '../features/onboarding/LanguagePickerScreen';
import { LudoGameScreen } from '../games/ludo/screens/LudoGameScreen';
import { LudoResultScreen } from '../games/ludo/screens/LudoResultScreen';
import { useAppSelector } from './hooks';

export type RootStackParamList = {
  Language: undefined;
  Home: undefined;
  LudoGame: undefined;
  LudoResult: undefined;
  OnlineLobby: undefined;
  OnlineGame: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

/** First launch opens the language picker (FR-02); later launches go straight home. */
export function RootNavigator() {
  const language = useAppSelector(state => state.settings.language);

  useEffect(() => {
    if (language) {
      setLanguage(language);
    }
  }, [language]);

  return (
    <Stack.Navigator
      initialRouteName={language ? 'Home' : 'Language'}
      screenOptions={{ headerShown: false, animation: 'fade' }}
    >
      <Stack.Screen name="Language" component={LanguagePickerScreen} />
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="LudoGame" component={LudoGameScreen} />
      <Stack.Screen name="LudoResult" component={LudoResultScreen} />
      <Stack.Screen name="OnlineLobby" component={OnlineLobbyScreen} />
      <Stack.Screen name="OnlineGame" component={OnlineGameScreen} />
    </Stack.Navigator>
  );
}
