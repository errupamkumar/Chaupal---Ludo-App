module.exports = {
  root: true,
  extends: '@react-native',
  ignorePatterns: ['android/', 'coverage/', 'node_modules/'],
  rules: {
    // Game engines must be deterministic: randomness only from the seeded RNG (ADR-0007).
    'no-restricted-properties': [
      'error',
      { object: 'Math', property: 'random', message: 'Use the seeded RNG from src/games/core/rng.' },
    ],
    'no-console': 'error',
  },
  overrides: [
    { files: ['jest.setup.js', '*.config.js', 'scripts/**'], env: { node: true } },
  ],
};
