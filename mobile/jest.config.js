module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Reanimated 4 + Worklets run their web (JS) implementation under Jest, so screens can render.
  resolver: 'react-native-reanimated/jest/resolver',
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|@shopify/react-native-skia|react-native-.*|@noble/hashes|fast-check|@reduxjs/toolkit|immer|redux|reselect|react-redux|i18next|react-i18next)/)',
  ],
  testPathIgnorePatterns: ['/node_modules/', '/android/'],
  // Coverage gate on business logic (build prompt §9: ≥ 70 % on mobile business logic).
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/index.ts',
    '!src/**/*.test-helpers.ts',
  ],
  coverageThreshold: {
    global: { lines: 70, branches: 70, functions: 70, statements: 70 },
  },
};
