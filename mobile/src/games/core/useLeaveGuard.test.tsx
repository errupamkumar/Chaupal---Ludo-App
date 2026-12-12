import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLeaveGuard } from './useLeaveGuard';

jest.mock('../../core/audio/useAudio', () => ({ useTapSound: () => () => undefined }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

type Stack = { Home: undefined; Game: { active: boolean } };
const Nav = createNativeStackNavigator<Stack>();
const ref = createNavigationContainerRef<Stack>();

function HomeScreen() {
  return <Text>home-screen</Text>;
}

function GameScreen({
  route,
  navigation,
}: {
  route: { params: { active: boolean } };
  navigation: { popTo: (name: 'Home') => void };
}) {
  const guard = useLeaveGuard(route.params.active);
  return (
    <View>
      <Text>{guard.paused ? 'paused' : 'playing'}</Text>
      <Pressable testID="house" onPress={() => navigation.popTo('Home')}>
        <Text>🏠</Text>
      </Pressable>
      {guard.dialog}
    </View>
  );
}

async function openGame(active: boolean) {
  await render(
    <NavigationContainer ref={ref}>
      <Nav.Navigator initialRouteName="Home">
        <Nav.Screen name="Home" component={HomeScreen} />
        <Nav.Screen name="Game" component={GameScreen as never} />
      </Nav.Navigator>
    </NavigationContainer>,
  );
  await act(async () => ref.navigate('Game', { active }));
  expect(ref.getCurrentRoute()?.name).toBe('Game');
}

describe('P1-2 leave confirmation', () => {
  it('asks before 🏠 leaves a game in progress and pauses the computer meanwhile', async () => {
    await openGame(true);
    await act(async () => fireEvent.press(screen.getByTestId('house')));

    expect(screen.getByTestId('leave-dialog')).toBeTruthy();
    expect(screen.getByText('paused')).toBeTruthy();
    expect(ref.getCurrentRoute()?.name).toBe('Game');
  });

  it('stays on the table when the player picks "Keep playing"', async () => {
    await openGame(true);
    await act(async () => fireEvent.press(screen.getByTestId('house')));
    await act(async () => fireEvent.press(screen.getByTestId('leave-dialog-stay')));

    expect(screen.queryByTestId('leave-dialog')).toBeNull();
    expect(screen.getByText('playing')).toBeTruthy();
    expect(ref.getCurrentRoute()?.name).toBe('Game');
  });

  it('leaves when the player confirms', async () => {
    await openGame(true);
    await act(async () => fireEvent.press(screen.getByTestId('house')));
    await act(async () => fireEvent.press(screen.getByTestId('leave-dialog-leave')));

    expect(ref.getCurrentRoute()?.name).toBe('Home');
    // Back to the existing Home, not a second Home stacked over the game (B13).
    expect(ref.getRootState()?.routes.map(r => r.name)).toEqual(['Home']);
  });

  it('catches the phone Back button too (a go-back action)', async () => {
    await openGame(true);
    await act(async () => ref.goBack());

    expect(screen.getByTestId('leave-dialog')).toBeTruthy();
    expect(ref.getCurrentRoute()?.name).toBe('Game');
  });

  it('does not ask once the game is over', async () => {
    await openGame(false);
    await act(async () => fireEvent.press(screen.getByTestId('house')));

    expect(screen.queryByTestId('leave-dialog')).toBeNull();
    expect(ref.getRootState()?.routes.map(r => r.name)).toEqual(['Home']);
  });
});
