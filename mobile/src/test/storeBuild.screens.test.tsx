import { act, fireEvent, screen } from '@testing-library/react-native';
import { voice } from '../core/voice/voicePrompter';
import { APP_DEVELOPER } from '../core/app/appInfo';
import { isWelcomePending, WELCOME_MS } from '../features/home/welcome';
import { NAME_SAVE_MS } from '../features/profile/ProfileScreen';
import {
  lastSetupRemembered,
  matchRecorded,
  profileEdited,
} from '../features/profile/profileSlice';
import { AVATARS } from '../games/core/players';
import { legalMoves } from '../games/ludo/engine/ludo';
import { seedFor } from '../games/sim/simulate';
import { QUICK_CONFIG } from '../games/ludo/match/presets';
import {
  moveRequested,
  offlineMatchStarted,
  pendingBotMove,
} from '../games/ludo/match/ludoMatchSlice';
import { renderApp } from './appHarness';

jest.mock('../core/design/Toran', () => ({ Toran: () => null }));
jest.mock('../core/design/ChaupalEmblem', () => ({ ChaupalEmblem: () => null }));
jest.mock('../core/design/Goti', () => ({ Goti: () => null, PawnShape: () => null }));
jest.mock('../features/home/DuskSky', () => ({ HeroSky: () => null, WelcomeSky: () => null }));
jest.mock('../games/ludo/board/LudoBoard', () => ({ LudoBoard: () => null }));
jest.mock('../games/snakes/board/SnakesBoard', () => ({ SnakesBoard: () => null }));
jest.mock('../games/core/TableSky', () => ({ TableSky: () => null }));
jest.mock('../core/design/MiniBoard', () => ({ MiniBoard: () => null }));
// Fixed dice seeds: every run plays the same games, so a failure always reproduces.
jest.mock('../games/core/seed', () => ({
  ...jest.requireActual('../games/core/seed'),
  newOfflineSeed: () => 'a1'.repeat(32),
}));
jest.mock('../core/network/endpoints', () => ({
  ...jest.requireActual('../core/network/endpoints'),
  ONLINE_AVAILABLE: false,
  SERVER_SETTING_VISIBLE: false,
}));

const press = async (testID: string) => {
  await act(async () => fireEvent.press(screen.getByTestId(testID)));
};
const routeNames = (nav: Awaited<ReturnType<typeof renderApp>>['nav']) =>
  nav.getRootState()?.routes.map(r => r.name);
/** Waits in real time for the screens' short timers (next question, speech, welcome). */
const wait = async (ms: number) => {
  await act(() => new Promise<void>(resolve => setTimeout(resolve, ms)));
};
/** Game setup asks one question per screen: press "Next" until `step` is on screen. */
const nextUntil = async (step: string) => {
  for (let i = 0; i < 8 && !screen.queryByTestId(`setup-step-${step}`); i++) {
    await press('setup-next');
  }
  expect(screen.getByTestId(`setup-step-${step}`)).toBeTruthy();
};

describe('Phase 2 screens: first launch and home (store build, offline)', () => {
  it('asks for the language first, then shows home in that language', async () => {
    const { nav, store } = await renderApp({ language: null });
    expect(nav.getCurrentRoute()?.name).toBe('Language');
    // No text-to-speech under Jest, so no silent "listen" buttons (B10).
    expect(screen.queryByTestId('listen-hi')).toBeNull();
    // The maker's credit, from the one APP_DEVELOPER constant (redesign step 11).
    expect(screen.getByText(`Made in India by ${APP_DEVELOPER}`)).toBeTruthy();

    await press('language-hi');
    expect(store.getState().settings.language).toBe('hi');
    expect(nav.getCurrentRoute()?.name).toBe('Home');
    // Home buttons are icon-first: "How to play" is the ❓ button's label, the tiles show one word.
    expect(screen.getByLabelText('कैसे खेलें')).toBeTruthy();
    expect(screen.getByText('पास करो, खेलो')).toBeTruthy();
  });

  // The owner removed all voice (2026-12-13): choosing a language is silent.
  it('chooses a language without speaking, and does not greet twice', async () => {
    const speak = jest.spyOn(voice, 'speak');
    try {
      await renderApp({ language: null, welcome: true });
      await press('language-bho');
      expect(speak).not.toHaveBeenCalled();
      expect(screen.queryByTestId('welcome')).toBeNull();
    } finally {
      speak.mockRestore();
    }
  });

  it('a tap closes the welcome, and it shows only once per launch', async () => {
    await renderApp({ welcome: true });
    expect(screen.getByText('Namaste!')).toBeTruthy();
    await press('welcome');
    expect(screen.queryByTestId('welcome')).toBeNull();
    expect(isWelcomePending()).toBe(false);
  });

  it('offers only the offline games: no online, coins, daily reward or leaderboard (P0-2)', async () => {
    await renderApp();
    for (const id of ['mode-computer', 'mode-local', 'mode-team', 'mode-snakes']) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
    for (const id of ['mode-online', 'mode-friends', 'open-daily', 'open-leaderboard']) {
      expect(screen.queryByTestId(id)).toBeNull();
    }
  });

  it('greets a new player with "learn in 1 minute" and always offers "How to play" (P1-1)', async () => {
    const { nav } = await renderApp();
    expect(screen.getByTestId('learn')).toBeTruthy();
    await press('how-to-play');
    expect(nav.getCurrentRoute()?.name).toBe('HowToPlay');
  });

  it('after a finished game offers "Play again" with the same choices, not "learn" (redesign)', async () => {
    const { nav, store } = await renderApp({
      prepare: s => {
        s.dispatch(matchRecorded({ game: 'snakes', matchKey: 'm1', won: true }));
        s.dispatch(
          lastSetupRemembered({ game: 'snakes', mode: 'computer', players: 3, board: 'jungle' }),
        );
      },
    });
    expect(screen.queryByTestId('learn')).toBeNull();
    expect(screen.queryByTestId('resume')).toBeNull();
    await press('play-again-home');
    expect(nav.getCurrentRoute()?.name).toBe('SnakesGame');
    expect(store.getState().snakesMatch.board).toBe('jungle');
    expect(store.getState().snakesMatch.players).toHaveLength(3);
  });

  it('shows online only as a locked "coming soon" tile with a message (release 1.0)', async () => {
    jest.useFakeTimers();
    try {
      const { nav } = await renderApp();
      // Same form as the other mode tiles, marked as not playable yet; no offline sign any more.
      expect(screen.getByTestId('online-soon').props.accessibilityState).toEqual({
        disabled: true,
      });
      expect(
        screen.getByLabelText('Online · friends far away. Needs internet · coming soon'),
      ).toBeTruthy();
      expect(screen.queryByText('No internet needed')).toBeNull();
      await press('online-soon');
      expect(screen.getByText('🌐 Online play comes in a later update')).toBeTruthy();
      expect(nav.getCurrentRoute()?.name).toBe('Home');
      await act(async () => jest.advanceTimersByTime(2_000));
      expect(screen.queryByTestId('toast')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('hides the developer server setting and shows the offline stats note', async () => {
    const { nav } = await renderApp();
    await press('open-settings');
    expect(nav.getCurrentRoute()?.name).toBe('Settings');
    expect(screen.queryByTestId('server-url')).toBeNull();

    await act(async () => nav.navigate('Profile'));
    expect(screen.getByText('Every game you play on this phone is counted here.')).toBeTruthy();
  });
});

describe('Owner feedback: welcome and voice', () => {
  it('offers a real "Play again" button on the welcome that starts the last game (redesign step 10)', async () => {
    const { nav } = await renderApp({
      welcome: true,
      prepare: s => {
        s.dispatch(matchRecorded({ game: 'snakes', matchKey: 'w1', won: false }));
        s.dispatch(
          lastSetupRemembered({ game: 'snakes', mode: 'computer', players: 2, board: 'classic' }),
        );
      },
    });
    expect(screen.getByTestId('welcome')).toBeTruthy();
    await press('welcome-action');
    expect(screen.queryByTestId('welcome')).toBeNull();
    expect(nav.getCurrentRoute()?.name).toBe('SnakesGame');
  });

  it('welcomes the player by name when the app opens, silently, then shows Home', async () => {
    const speak = jest.spyOn(voice, 'speak');
    try {
      await renderApp({
        welcome: true,
        prepare: store =>
          store.dispatch(
            profileEdited({ name: 'Ramesh', avatar: store.getState().profile.avatar }),
          ),
      });
      expect(screen.getByTestId('welcome')).toBeTruthy();
      expect(screen.getByText('Namaste, Ramesh!')).toBeTruthy();
      expect(screen.getByText('Welcome to Chaupal')).toBeTruthy();

      await wait(400);
      // No voice since 2026-12-13 (owner's choice).
      expect(speak).not.toHaveBeenCalled();
      await wait(WELCOME_MS);
      expect(screen.queryByTestId('welcome')).toBeNull();
      expect(screen.getByTestId('mode-computer')).toBeTruthy();
    } finally {
      speak.mockRestore();
    }
  }, 15_000);

  it('Settings: no voice switch or voice download; sound, music and vibration stay', async () => {
    const { store } = await renderApp();
    await press('open-settings');
    // The owner removed all voice (2026-12-13).
    expect(screen.queryByTestId('toggle-voice')).toBeNull();
    expect(screen.queryByTestId('voice-missing')).toBeNull();
    expect(screen.getByTestId('toggle-music')).toBeTruthy();
    expect(screen.getByTestId('toggle-haptics')).toBeTruthy();
    await act(async () => fireEvent(screen.getByTestId('toggle-sound'), 'valueChange', false));
    expect(store.getState().settings.sound).toBe(false);
  });

  it('Settings: whole rows switch, language chips, board pictures, help and the developer (redesign step 13)', async () => {
    const { nav, store } = await renderApp();
    await press('open-settings');
    // The whole row is the switch for touch and TalkBack.
    const music = screen.getByRole('switch', { name: 'Music' });
    expect(music.props.accessibilityState).toEqual({ checked: true });
    await act(async () => fireEvent.press(music));
    expect(store.getState().settings.music).toBe(false);
    expect(screen.getByRole('switch', { name: 'Music' }).props.accessibilityState).toEqual({
      checked: false,
    });

    expect(screen.getByTestId('settings-language')).toBeTruthy();
    await press('settings-language-hi');
    expect(store.getState().settings.language).toBe('hi');
    expect(screen.getByText('सेटिंग्स')).toBeTruthy();
    expect(nav.getCurrentRoute()?.name).toBe('Settings');
    await press('settings-language-en');

    await press('theme-royal');
    expect(store.getState().settings.theme).toBe('royal');
    expect(screen.getByTestId('theme-royal').props.accessibilityState).toEqual({ selected: true });

    expect(screen.getByLabelText(`Developer: ${APP_DEVELOPER}`)).toBeTruthy();
    expect(screen.queryByText(/coming soon/i)).toBeNull();

    await press('settings-howto');
    expect(nav.getCurrentRoute()?.name).toBe('HowToPlay');
  });

  it('Profile saves the name by itself after typing and the face at once, with no Save button (redesign step 14)', async () => {
    const { nav, store } = await renderApp({
      prepare: s =>
        s.dispatch(profileEdited({ name: 'Ramesh', avatar: s.getState().profile.avatar })),
    });
    await act(async () => nav.navigate('Profile'));
    expect(screen.queryByTestId('profile-save')).toBeNull();
    expect(screen.queryByTestId('profile-saved')).toBeNull();

    await act(async () => fireEvent.changeText(screen.getByTestId('profile-name'), 'Sita'));
    expect(store.getState().profile.name).toBe('Ramesh');
    await wait(NAME_SAVE_MS + 100);
    expect(store.getState().profile.name).toBe('Sita');
    expect(screen.getByTestId('profile-saved')).toBeTruthy();

    const face = AVATARS.find(a => a !== store.getState().profile.avatar)!;
    await act(async () => fireEvent.press(screen.getByLabelText(face)));
    expect(store.getState().profile.avatar).toBe(face);

    // Leaving before the wait still keeps what was typed.
    await act(async () => fireEvent.changeText(screen.getByTestId('profile-name'), 'Gita'));
    await press('back');
    expect(store.getState().profile.name).toBe('Gita');

    expect(screen.queryByText(/coin/i)).toBeNull();
  });
});

describe('Owner feedback: game setup, one question per screen', () => {
  it('a tapped answer moves on by itself, and Back goes one question back', async () => {
    const { nav } = await renderApp();
    await press('mode-computer');
    expect(screen.getByTestId('setup-step-players')).toBeTruthy();

    await press('players-2');
    await wait(500);
    expect(screen.getByTestId('setup-step-names')).toBeTruthy();

    await press('back');
    expect(screen.getByTestId('setup-step-players')).toBeTruthy();
    await press('back');
    expect(nav.getCurrentRoute()?.name).toBe('Home');
  });

  it('Pass & Play asks every name; the game uses them and the next game remembers them', async () => {
    const { nav, store } = await renderApp();
    await press('mode-local');
    await press('players-3');
    await wait(500);
    expect(screen.getByTestId('setup-step-names')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('my-name'), 'Ramesh');
    await fireEvent.changeText(screen.getByTestId('friend-name-0'), 'Sita');
    await fireEvent.changeText(screen.getByTestId('friend-name-1'), 'Mohan');
    await nextUntil('length');
    await press('start');

    expect(nav.getCurrentRoute()?.name).toBe('LudoGame');
    const match = store.getState().ludoMatch;
    expect(match.players.map(p => p.name)).toEqual(['Ramesh', 'Sita', 'Mohan']);
    expect(store.getState().profile.name).toBe('Ramesh');
    expect(store.getState().profile.friendNames.slice(0, 2)).toEqual(['Sita', 'Mohan']);

    await press('leave-game');
    await press('leave-dialog-leave');
    await press('mode-local');
    await press('players-3');
    await wait(500);
    expect(screen.getByTestId('my-name').props.value).toBe('Ramesh');
    expect(screen.getByTestId('friend-name-0').props.value).toBe('Sita');
    expect(screen.getByTestId('friend-name-1').props.value).toBe('Mohan');
  });
});

describe('Phase 2 screens: how to play', () => {
  // Redesign step 12: one card at a time, with ◀ ▶ to move and "Practise with Dada" at the end.
  it('shows 8 Ludo cards and 6 Snakes cards, then starts a game against the computer', async () => {
    const { nav } = await renderApp();
    await press('how-to-play');
    const ludo = ['goal', 'six', 'move', 'again', 'cut', 'safe', 'home', 'win'];
    expect(screen.queryByTestId('help-prev')).toBeNull();
    for (const [i, key] of ludo.entries()) {
      expect(screen.getByTestId(`rule-${key}`)).toBeTruthy();
      expect(screen.getByText(`Step ${i + 1} of 8`)).toBeTruthy();
      if (key === 'six') {
        expect(screen.getByText('Roll a 6 to come out')).toBeTruthy();
      }
      if (i < ludo.length - 1) {
        expect(screen.queryByTestId('help-play')).toBeNull();
        await press('help-next');
      }
    }
    expect(screen.queryByTestId('help-next')).toBeNull();
    await press('help-prev');
    expect(screen.getByTestId('rule-home')).toBeTruthy();

    await press('help-game-snakes');
    const snakes = ['goal', 'move', 'ladder', 'snake', 'again', 'exact'];
    for (const [i, key] of snakes.entries()) {
      expect(screen.getByTestId(`rule-${key}`)).toBeTruthy();
      expect(screen.queryByTestId('rule-cut')).toBeNull();
      if (i < snakes.length - 1) {
        await press('help-next');
      }
    }

    await press('help-play');
    expect(nav.getCurrentRoute()?.name).toBe('Setup');
    expect(nav.getCurrentRoute()?.params).toEqual({ game: 'snakes', mode: 'computer' });
  });
});

describe('Phase 2 screens: playing and leaving', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('Ludo: start a quick game, roll, ask before leaving, then continue from home', async () => {
    const { nav, store } = await renderApp();
    await press('mode-computer');
    await nextUntil('length');
    await press('variant-quick');
    await press('start');
    expect(nav.getCurrentRoute()?.name).toBe('LudoGame');

    await press('dice');
    expect(store.getState().ludoMatch.moveCount).toBeGreaterThanOrEqual(1);

    await press('leave-game');
    expect(screen.getByTestId('leave-dialog')).toBeTruthy();
    await press('leave-dialog-stay');
    expect(screen.queryByTestId('leave-dialog')).toBeNull();
    expect(nav.getCurrentRoute()?.name).toBe('LudoGame');

    await press('leave-game');
    await press('leave-dialog-leave');
    expect(routeNames(nav)).toEqual(['Home']);
    expect(store.getState().ludoMatch.game).not.toBeNull();

    await press('resume');
    expect(nav.getCurrentRoute()?.name).toBe('LudoGame');
  });

  it('Snakes: start, roll, and leave with the same question', async () => {
    const { nav, store } = await renderApp();
    await press('mode-snakes');
    await nextUntil('board');
    await press('start');
    expect(nav.getCurrentRoute()?.name).toBe('SnakesGame');

    await press('dice');
    expect(store.getState().snakesMatch.moveCount).toBe(1);

    await press('leave-game');
    await press('leave-dialog-leave');
    expect(routeNames(nav)).toEqual(['Home']);
    expect(screen.getByTestId('resume-snakes')).toBeTruthy();
  });

  it('the computer keeps playing on its own turn, and pauses while "Leave?" is open', async () => {
    const { store } = await renderApp();
    await press('mode-computer');
    await nextUntil('length');
    await press('variant-quick');
    await press('start');
    // Play the human's turn (roll, and pick the first token when asked) until the computer's turn.
    for (let i = 0; i < 50 && store.getState().ludoMatch.game?.current === 0; i++) {
      const game = store.getState().ludoMatch.game;
      if (game?.phase === 'roll') {
        await press('dice');
      } else if (game) {
        const move = legalMoves(game, 0)[0];
        await act(async () => {
          store.dispatch(moveRequested(move as NonNullable<typeof move>));
        });
      }
    }
    expect(store.getState().ludoMatch.game?.current).not.toBe(0);

    await press('leave-game');
    const paused = store.getState().ludoMatch.moveCount;
    await act(async () => jest.advanceTimersByTime(5_000));
    expect(store.getState().ludoMatch.moveCount).toBe(paused);

    await press('leave-dialog-stay');
    await act(async () => jest.advanceTimersByTime(1_500));
    expect(store.getState().ludoMatch.moveCount).toBeGreaterThan(paused);
  });
});

describe('Phase 2 screens: result', () => {
  it('shows the winner with "play again" and "home" after a finished game', async () => {
    const { nav } = await renderApp({
      prepare: store => {
        store.dispatch(
          offlineMatchStarted({
            config: QUICK_CONFIG,
            seed: seedFor('result-screen'),
            controllers: ['bot', 'bot'],
          }),
        );
        for (let i = 0; i < 5_000; i++) {
          const move = pendingBotMove(store.getState().ludoMatch);
          if (!move) {
            break;
          }
          store.dispatch(moveRequested(move));
        }
      },
    });
    const speak = jest.spyOn(voice, 'speak');
    jest.useFakeTimers();
    await act(async () => nav.navigate('Result', { game: 'ludo' }));
    expect(screen.getByTestId('result-headline')).toBeTruthy();
    // Not said aloud: no voice since 2026-12-13 (owner's choice).
    await act(async () => jest.advanceTimersByTime(800));
    expect(speak).not.toHaveBeenCalled();
    speak.mockRestore();
    jest.useRealTimers();
    expect(screen.getByTestId('play-again')).toBeTruthy();
    // The reward card shows the stars from this match; nothing to claim (redesign step 9).
    expect(screen.getByTestId('reward')).toBeTruthy();
    expect(screen.getByText(/^\+\d+ ⭐$/)).toBeTruthy();

    await press('go-home');
    expect(routeNames(nav)).toEqual(['Home']);
  });
});
