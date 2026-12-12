import { act, fireEvent, screen } from '@testing-library/react-native';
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
jest.mock('../games/ludo/board/LudoBoard', () => ({ LudoBoard: () => null }));
jest.mock('../games/snakes/board/SnakesBoard', () => ({ SnakesBoard: () => null }));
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

describe('Phase 2 screens: first launch and home (store build, offline)', () => {
  it('asks for the language first, then shows home in that language', async () => {
    const { nav, store } = await renderApp({ language: null });
    expect(nav.getCurrentRoute()?.name).toBe('Language');
    // No text-to-speech under Jest, so no silent "listen" buttons (B10).
    expect(screen.queryByTestId('listen-hi')).toBeNull();

    await press('language-hi');
    expect(store.getState().settings.language).toBe('hi');
    expect(nav.getCurrentRoute()?.name).toBe('Home');
    expect(screen.getAllByText('कैसे खेलें').length).toBeGreaterThan(0);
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

  it('hides the developer server setting and shows the offline stats note', async () => {
    const { nav } = await renderApp();
    await press('open-settings');
    expect(nav.getCurrentRoute()?.name).toBe('Settings');
    expect(screen.queryByTestId('server-url')).toBeNull();

    await act(async () => nav.navigate('Profile'));
    expect(screen.getByText('Every game you play on this phone is counted here.')).toBeTruthy();
  });
});

describe('Phase 2 screens: how to play', () => {
  it('shows 8 Ludo cards and 6 Snakes cards, then starts a game against the computer', async () => {
    const { nav } = await renderApp();
    await press('how-to-play');
    for (const key of ['goal', 'six', 'move', 'again', 'cut', 'safe', 'home', 'win']) {
      expect(screen.getByTestId(`rule-${key}`)).toBeTruthy();
    }
    expect(screen.getByText('Roll a 6 to come out')).toBeTruthy();

    await press('help-game-snakes');
    expect(screen.getByTestId('rule-ladder')).toBeTruthy();
    expect(screen.queryByTestId('rule-cut')).toBeNull();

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
    await act(async () => nav.navigate('Result', { game: 'ludo' }));
    expect(screen.getByTestId('result-headline')).toBeTruthy();
    expect(screen.getByTestId('play-again')).toBeTruthy();

    await press('go-home');
    expect(routeNames(nav)).toEqual(['Home']);
  });
});
