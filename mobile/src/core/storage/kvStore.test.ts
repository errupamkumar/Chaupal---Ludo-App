import { createMemoryStore, createMmkvStore, readJson, writeJson } from './kvStore';

describe('NFR-Offline key-value storage', () => {
  it('round-trips JSON values', () => {
    const store = createMemoryStore();
    writeJson(store, 'k', { language: 'hi' });
    expect(readJson(store, 'k')).toEqual({ language: 'hi' });
  });

  it('returns undefined for a missing key', () => {
    expect(readJson(createMemoryStore(), 'missing')).toBeUndefined();
  });

  it('drops a corrupt value instead of crashing', () => {
    const store = createMemoryStore();
    store.set('k', '{not json');
    expect(readJson(store, 'k')).toBeUndefined();
    expect(store.getString('k')).toBeUndefined();
  });

  it('wraps MMKV with the same interface', () => {
    const store = createMmkvStore('test');
    store.set('a', '1');
    expect(store.getString('a')).toBe('1');
    store.remove('a');
    expect(store.getString('a')).toBeUndefined();
  });
});
