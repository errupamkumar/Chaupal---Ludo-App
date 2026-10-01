/* global jest */
// Native modules are replaced by in-memory fakes in unit tests.
jest.mock('react-native-mmkv', () => {
  const store = new Map();
  return {
    createMMKV: () => ({
      getString: key => store.get(key),
      set: (key, value) => store.set(key, value),
      remove: key => store.delete(key),
    }),
  };
});
