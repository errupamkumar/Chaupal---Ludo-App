# Screen tests

`appHarness.tsx` renders the real app (store, navigation, translations) with in-memory storage, so a test can tap through screens like a player.

Each screen test file mocks these things at its top, because `jest.mock` only works in the test file itself:

```ts
// Skia drawings cannot render under Jest: replace them with plain views.
jest.mock('../core/design/Toran', () => ({ Toran: () => null }));
jest.mock('../core/design/ChaupalEmblem', () => ({ ChaupalEmblem: () => null }));
jest.mock('../core/design/Goti', () => ({ Goti: () => null, PawnShape: () => null }));
jest.mock('../features/home/DuskSky', () => ({ HeroSky: () => null, WelcomeSky: () => null }));
jest.mock('../games/ludo/board/LudoBoard', () => ({ LudoBoard: () => null }));
jest.mock('../games/snakes/board/SnakesBoard', () => ({ SnakesBoard: () => null }));
jest.mock('../games/core/TableSky', () => ({ TableSky: () => null }));
jest.mock('../core/design/MiniBoard', () => ({ MiniBoard: () => null }));
// Test the store build (release 1.0 is offline-only).
jest.mock('../core/network/endpoints', () => ({
  ...jest.requireActual('../core/network/endpoints'),
  ONLINE_AVAILABLE: false,
  SERVER_SETTING_VISIBLE: false,
}));
```

The board drawing itself is covered by its geometry tests. The full game is covered by the engine, slice and simulation tests and by the on-device E2E run (`scripts/e2e-android.sh`).
