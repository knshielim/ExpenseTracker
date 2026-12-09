import { get, set, del } from 'idb-keyval';
import type { StateStorage } from 'zustand/middleware';

export const STORAGE_KEY = 'saku-data';
export const SCHEMA_VERSION = 2;

/** Set when persisted data could not be read; the UI shows a recovery banner. */
export const storageHealth = { corrupted: false, backupKey: '' as string };

/** IndexedDB-backed storage for zustand `persist`, falling back to localStorage when IDB is unavailable. */
export const idbStorage: StateStorage = {
  getItem: async (name) => {
    try {
      const v = await get<string>(name);
      if (v == null) return null;
      try {
        JSON.parse(v);
        return v;
      } catch {
        const backupKey = `${name}-corrupt-${Date.now()}`;
        await set(backupKey, v);
        storageHealth.corrupted = true;
        storageHealth.backupKey = backupKey;
        return null;
      }
    } catch {
      try {
        return localStorage.getItem(name);
      } catch {
        return null;
      }
    }
  },
  setItem: async (name, value) => {
    try {
      await set(name, value);
    } catch {
      try {
        localStorage.setItem(name, value);
      } catch {
        /* storage full or unavailable — nothing more we can do */
      }
    }
  },
  removeItem: async (name) => {
    try {
      await del(name);
    } catch {
      /* ignore */
    }
  },
};

export async function saveReceipt(id: string, dataUrl: string) {
  await set(`receipt:${id}`, dataUrl);
}
export async function loadReceipt(id: string): Promise<string | undefined> {
  return get<string>(`receipt:${id}`);
}
export async function deleteReceipt(id: string) {
  await del(`receipt:${id}`);
}

/** Small synchronous mirror for values needed before first paint (theme, accent). */
export function mirror(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}
