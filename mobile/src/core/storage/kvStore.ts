/**
 * Small key-value persistence behind an interface (ADR-0005), so features never import MMKV
 * directly and tests use an in-memory store.
 */
import { createMMKV } from 'react-native-mmkv';

export interface KeyValueStore {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export function createMmkvStore(id = 'chaupal'): KeyValueStore {
  const mmkv = createMMKV({ id });
  return {
    getString: key => mmkv.getString(key),
    set: (key, value) => mmkv.set(key, value),
    remove: key => {
      mmkv.remove(key);
    },
  };
}

export function createMemoryStore(): KeyValueStore {
  const values = new Map<string, string>();
  return {
    getString: key => values.get(key),
    set: (key, value) => {
      values.set(key, value);
    },
    remove: key => {
      values.delete(key);
    },
  };
}

/** Reads JSON, returning undefined for a missing or corrupt value instead of throwing. */
export function readJson<T>(store: KeyValueStore, key: string): T | undefined {
  const raw = store.getString(key);
  if (raw === undefined) {
    return undefined;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    store.remove(key);
    return undefined;
  }
}

export function writeJson(store: KeyValueStore, key: string, value: unknown): void {
  store.set(key, JSON.stringify(value));
}
