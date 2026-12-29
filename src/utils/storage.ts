import type { FocusFlowState } from '../types';

export const STORAGE_KEY = 'focusflow_ai_state_v1';
const IDB_NAME = 'FocusFlowOS_DB';
const IDB_STORE = 'state_snapshots';
const IDB_RECORD_KEY = 'primary_state';

export function validateImportedState(candidate: unknown): candidate is FocusFlowState {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Record<string, unknown>;
  return (
    typeof obj.version === 'number' &&
    typeof obj.prayerSettings === 'object' &&
    obj.prayerSettings !== null &&
    Array.isArray(obj.fixedCommitments) &&
    Array.isArray(obj.flexibleGoals) &&
    Array.isArray(obj.flashcards) &&
    Array.isArray(obj.inboxItems)
  );
}

export function loadStateFromLocalStorage(fallback: FocusFlowState): FocusFlowState {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validateImportedState(parsed)) {
      return {
        ...fallback,
        ...parsed,
        prayerSettings: { ...fallback.prayerSettings, ...parsed.prayerSettings },
        focusPrefs: { ...fallback.focusPrefs, ...(parsed.focusPrefs ?? {}) },
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveStateToLocalStorage(state: FocusFlowState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly
  }
  void mirrorStateToIndexedDB(state);
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function mirrorStateToIndexedDB(state: FocusFlowState): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(state, IDB_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function recoverStateFromIndexedDB(): Promise<FocusFlowState | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        const val = req.result;
        resolve(validateImportedState(val) ? val : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function serializeStateForExport(state: FocusFlowState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedJson(jsonText: string): { ok: true; state: FocusFlowState } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (!validateImportedState(parsed)) {
      return { ok: false, error: 'JSON file does not match the FocusFlow AI backup schema.' };
    }
    return { ok: true, state: parsed };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON file.',
    };
  }
}
