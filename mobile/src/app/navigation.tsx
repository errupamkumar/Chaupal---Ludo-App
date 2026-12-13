import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useEffect } from 'react';
import { setLanguage } from '../core/i18n/i18n';
import { HowToPlayScreen } from '../features/help/HowToPlayScreen';
import { HomeScreen } from '../features/home/HomeScreen';
import { LeaderboardScreen } from '../features/leaderboard/LeaderboardScreen';
import { OnlineGameScreen } from '../features/online/OnlineGameScreen';
import { OnlineLobbyScreen } from '../features/online/OnlineLobbyScreen';
import { QuickMatchScreen } from '../features/online/QuickMatchScreen';
import { LanguagePickerScreen } from '../features/onboarding/LanguagePickerScreen';
import { ProfileScreen } from '../features/profile/ProfileScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { GameSetupScreen } from '../features/setup/GameSetupScreen';
import type { PlayMode } from '../games/core/players';
import type { LudoVariant } from '../games/ludo/match/presets';
import { LudoGameScreen } from '../games/ludo/screens/LudoGameScreen';
import { MatchResultScreen } from '../games/core/MatchResultScreen';
import { SnakesGameScreen } from '../games/snakes/screens/SnakesGameScreen';
import { useAppSelector } from './hooks';

export type GameKind = 'ludo' | 'snakes';

export type RootStackParamList = {
  Language: undefined;
  Home: undefined;
  Setup: { game: GameKind; mode: PlayMode; variant?: LudoVariant };
  LudoGame: undefined;
  SnakesGame: undefined;
  Result: { game: GameKind };
  OnlineLobby: undefined;
  QuickMatch: undefined;
  OnlineGame: undefined;
  Leaderboard: undefined;
  Profile: undefined;
  Settings: undefined;
  HowToPlay: { game?: GameKind };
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
      {/* Setup is a pop-up card over the dimmed Home (redesign round 2). */}
      <Stack.Screen
        name="Setup"
        component={GameSetupScreen}
        options={{ presentation: 'transparentModal', animation: 'fade' }}
      />
      <Stack.Screen name="LudoGame" component={LudoGameScreen} />
      <Stack.Screen name="SnakesGame" component={SnakesGameScreen} />
      <Stack.Screen name="Result" component={MatchResultScreen} />
      <Stack.Screen name="OnlineLobby" component={OnlineLobbyScreen} />
      <Stack.Screen
        name="QuickMatch"
        component={QuickMatchScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen name="OnlineGame" component={OnlineGameScreen} />
      <Stack.Screen
        name="Leaderboard"
        component={LeaderboardScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="HowToPlay"
        component={HowToPlayScreen}
        options={{ animation: 'slide_from_right' }}
      />
    </Stack.Navigator>
  );
}
