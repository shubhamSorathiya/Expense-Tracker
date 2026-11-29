import { useMemo, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { Engine } from '../db/engine';
import { indexedDbAdapter } from '../db/persistence';
import * as repo from '../data/repo';
import { PREBUILT_COLLECTIONS, SETTINGS_KEYS } from '../domain/seed';
import { INR, currencyByCode, type CurrencyConfig } from '../domain/money';

export interface Profile {
  name: string;
  avatar: string | null;
}

interface DbState {
  engine: Engine | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  /** Bumped after every write; query hooks key off it. */
  revision: number;
  profile: Profile;
  currency: CurrencyConfig;
  onboarded: boolean;

  init: () => Promise<void>;
  refreshMeta: () => void;
  bump: () => void;
  setProfile: (profile: Partial<Profile>) => void;
  setCurrency: (code: string) => void;
  completeOnboarding: (profile: Profile) => Promise<void>;
  resetAll: () => Promise<void>;
}

export const useDb = create<DbState>((set, get) => ({
  engine: null,
  status: 'idle',
  error: null,
  revision: 0,
  profile: { name: '', avatar: null },
  currency: INR,
  onboarded: false,

  async init() {
    if (get().status === 'loading' || get().status === 'ready') return;
    set({ status: 'loading' });
    try {
      const engine = await Engine.open(indexedDbAdapter);

      // First run on this device: lay down the built-in collections.
      if (repo.getSetting(engine, SETTINGS_KEYS.seeded) !== '1') {
        engine.tx(() => {
          for (const c of PREBUILT_COLLECTIONS) {
            try {
              repo.createCollection(engine, c);
            } catch {
              /* already present — a partially seeded device */
            }
          }
          repo.setSetting(engine, SETTINGS_KEYS.seeded, '1');
        });
      }

      set({ engine, status: 'ready' });
      get().refreshMeta();

      // Never lose a write to a backgrounded tab.
      const flush = () => void engine.flush();
      window.addEventListener('pagehide', flush);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flush();
      });
    } catch (error) {
      set({ status: 'error', error: (error as Error).message });
    }
  },

  refreshMeta() {
    const { engine } = get();
    if (!engine) return;
    const s = repo.allSettings(engine);
    set({
      profile: {
        name: s[SETTINGS_KEYS.profileName] ?? '',
        avatar: s[SETTINGS_KEYS.profileAvatar] ?? null,
      },
      currency: currencyByCode(s[SETTINGS_KEYS.currency] ?? 'INR'),
      onboarded: s[SETTINGS_KEYS.onboarded] === '1',
    });
  },

  bump() {
    set((s) => ({ revision: s.revision + 1 }));
  },

  setProfile(partial) {
    const { engine } = get();
    if (!engine) return;
    engine.tx(() => {
      if (partial.name !== undefined) repo.setSetting(engine, SETTINGS_KEYS.profileName, partial.name);
      if (partial.avatar !== undefined) {
        repo.setSetting(engine, SETTINGS_KEYS.profileAvatar, partial.avatar ?? '');
      }
    });
    set((s) => ({ profile: { ...s.profile, ...partial }, revision: s.revision + 1 }));
  },

  setCurrency(code) {
    const { engine } = get();
    if (!engine) return;
    repo.setSetting(engine, SETTINGS_KEYS.currency, code);
    set((s) => ({ currency: currencyByCode(code), revision: s.revision + 1 }));
  },

  async completeOnboarding(profile) {
    const { engine } = get();
    if (!engine) return;
    engine.tx(() => {
      repo.setSetting(engine, SETTINGS_KEYS.profileName, profile.name);
      repo.setSetting(engine, SETTINGS_KEYS.profileAvatar, profile.avatar ?? '');
      repo.setSetting(engine, SETTINGS_KEYS.onboarded, '1');
    });
    set((s) => ({ profile, onboarded: true, revision: s.revision + 1 }));
    await engine.flush();
  },

  async resetAll() {
    const { engine } = get();
    if (!engine) return;
    await engine.wipe();
    engine.tx(() => {
      for (const c of PREBUILT_COLLECTIONS) repo.createCollection(engine, c);
      repo.setSetting(engine, SETTINGS_KEYS.seeded, '1');
    });
    await engine.flush();
    set({ profile: { name: '', avatar: null }, onboarded: false });
    get().bump();
  },
}));

/**
 * Run a synchronous query against the database and re-run it after any write.
 *
 * sql.js is synchronous, so there is no loading state to thread through the UI
 * and no chance of a component rendering a stale half of the screen — the list
 * and the totals are always read from the same snapshot in the same pass.
 */
export function useQuery<T>(fn: (engine: Engine) => T, deps: unknown[], fallback: T): T {
  const engine = useDb((s) => s.engine);
  const revision = useDb((s) => s.revision);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (engine ? fn(engine) : fallback), [engine, revision, ...deps]);
}

/**
 * Write helper: performs the mutation, re-runs every query, and resolves only
 * once the change is actually on disk.
 *
 * The SQLite export is synchronous but the IndexedDB write is not, so there is
 * a window of a few milliseconds where a committed record lives only in
 * memory. Awaiting the flush before the UI says "Record created" closes it —
 * a ledger must never confirm a write it could still lose.
 */
export function useMutate(): <T>(fn: (engine: Engine) => T) => Promise<T> {
  const engine = useDb((s) => s.engine);
  const bump = useDb((s) => s.bump);
  return useMemo(
    () =>
      async <T,>(fn: (e: Engine) => T): Promise<T> => {
        if (!engine) throw new Error('Database is not ready yet.');
        const result = fn(engine);
        bump();
        await engine.flush();
        return result;
      },
    [engine, bump],
  );
}

/** Re-render once a minute so "Today" rolls over without a reload. */
export function useNow(intervalMs = 60_000): number {
  return useSyncExternalStore(
    (onChange) => {
      const id = setInterval(onChange, intervalMs);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / intervalMs) * intervalMs,
    () => 0,
  );
}

/* -------------------------------------------------------------------------- */

const SQLITE_MAGIC = 'SQLite format 3\0';

export function isSqliteFile(bytes: Uint8Array): boolean {
  if (bytes.length < 16) return false;
  const header = new TextDecoder('latin1').decode(bytes.subarray(0, 16));
  return header === SQLITE_MAGIC;
}

/** Download the live database as a real .sqlite file anyone can open. */
export function exportDatabase(filename = 'paisa-track-backup.sqlite'): void {
  const engine = useDb.getState().engine;
  if (!engine) throw new Error('Database is not ready yet.');
  const bytes = engine.export();
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const url = URL.createObjectURL(new Blob([copy], { type: 'application/vnd.sqlite3' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Replace the local database with a backup file.
 *
 * The bytes are validated as SQLite *and* probed for this app's tables before
 * anything is overwritten, so picking the wrong file in the chooser cannot
 * destroy a ledger.
 */
export async function importDatabase(bytes: Uint8Array): Promise<void> {
  if (!isSqliteFile(bytes)) {
    throw new Error('That is not a SQLite database file.');
  }

  const { default: initSqlJs } = await import('sql.js');
  const wasmUrl = (await import('sql.js/dist/sql-wasm.wasm?url')).default;
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });

  let probe: InstanceType<typeof SQL.Database> | null = null;
  try {
    probe = new SQL.Database(bytes);
    const res = probe.exec(
      "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('records','collections','settings')",
    );
    const found = res[0]?.values.flat().length ?? 0;
    if (found < 3) throw new Error('That database is not a Paisa Track backup.');
  } finally {
    probe?.close();
  }

  await indexedDbAdapter.save(bytes);
  window.location.reload();
}
