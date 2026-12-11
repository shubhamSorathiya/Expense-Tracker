import { create } from 'zustand';
import { useDb } from './db';
import { toast } from './ui';
import { allSyncState, clearSyncState, setSyncState } from '../data/repo';
import { isConfigured, resetCursors, runSync, SyncError, type SyncOutcome } from '../sync/engine';
import { appsScriptTransport } from '../sync/transport';
import { PROTOCOL_VERSION, SYNC_KEYS, type PingResult } from '../sync/protocol';

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'offline';

interface SyncStoreState {
  status: SyncStatus;
  endpoint: string;
  secret: string;
  lastSyncAt: number | null;
  lastError: string | null;
  pending: boolean;
  lastOutcome: SyncOutcome | null;

  hydrate: () => void;
  connect: (endpoint: string, secret: string) => Promise<void>;
  disconnect: () => void;
  test: (endpoint: string, secret: string) => Promise<PingResult>;
  syncNow: (opts?: { silent?: boolean }) => Promise<void>;
  schedule: () => void;
  pullEverything: () => Promise<void>;
}

/** Set while a pull is writing, so its own writes do not trigger another sync. */
let applying = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let attempt = 0;

export const useSync = create<SyncStoreState>((set, get) => ({
  status: 'off',
  endpoint: '',
  secret: '',
  lastSyncAt: null,
  lastError: null,
  pending: false,
  lastOutcome: null,

  hydrate() {
    const engine = useDb.getState().engine;
    if (!engine) return;
    const s = allSyncState(engine);
    const endpoint = s[SYNC_KEYS.endpoint] ?? '';
    const configured = Boolean(endpoint) && s[SYNC_KEYS.enabled] !== '0';
    set({
      endpoint,
      secret: s[SYNC_KEYS.secret] ?? '',
      lastSyncAt: s[SYNC_KEYS.lastSyncAt] ? Number(s[SYNC_KEYS.lastSyncAt]) : null,
      lastError: s[SYNC_KEYS.lastError] || null,
      status: configured ? (navigator.onLine ? 'idle' : 'offline') : 'off',
    });
  },

  async test(endpoint, secret) {
    const transport = appsScriptTransport(endpoint.trim());
    const response = await transport({ v: PROTOCOL_VERSION, secret, op: 'ping' });
    if (!response.ok) throw new SyncError(response.error, response.code);
    return response as PingResult;
  },

  async connect(endpoint, secret) {
    const engine = useDb.getState().engine;
    if (!engine) throw new SyncError('Database is not ready yet.');

    // Never save an endpoint that has not answered.
    await get().test(endpoint, secret);

    engine.tx(() => {
      setSyncState(engine, SYNC_KEYS.endpoint, endpoint.trim());
      setSyncState(engine, SYNC_KEYS.secret, secret);
      setSyncState(engine, SYNC_KEYS.enabled, '1');
      setSyncState(engine, SYNC_KEYS.lastError, '');
      // A freshly connected Sheet must be read in full, and everything here
      // must be sent up, so start both cursors at zero.
      resetCursors(engine);
    });
    await engine.flush();

    get().hydrate();
    useDb.getState().bump();
    await get().syncNow();
  },

  disconnect() {
    const engine = useDb.getState().engine;
    if (!engine) return;
    clearSyncState(engine);
    void engine.flush();
    set({ status: 'off', endpoint: '', secret: '', lastSyncAt: null, lastError: null, pending: false });
    useDb.getState().bump();
  },

  async syncNow(opts = {}) {
    const engine = useDb.getState().engine;
    if (!engine || !isConfigured(engine)) return;
    if (get().status === 'syncing') return;

    if (!navigator.onLine) {
      set({ status: 'offline', pending: true });
      return;
    }

    set({ status: 'syncing' });
    const transport = appsScriptTransport(useSync.getState().endpoint);

    try {
      applying = true;
      const outcome = await runSync(engine, transport);
      applying = false;
      await engine.flush();

      attempt = 0;
      set({
        status: 'idle',
        pending: false,
        lastSyncAt: outcome.at,
        lastError: null,
        lastOutcome: outcome,
      });
      useDb.getState().bump();

      const changed =
        outcome.pulled.records + outcome.pulled.collections + outcome.pulled.deletions;
      if (!opts.silent && changed > 0) {
        toast(`Synced — ${changed} change${changed === 1 ? '' : 's'} from your Sheet`);
      }
    } catch (error) {
      applying = false;
      const message = (error as Error).message;
      const code = (error as SyncError).code;

      if (code === 'offline') {
        set({ status: 'offline', pending: true });
        return;
      }

      set({ status: 'error', lastError: message, pending: true });
      setSyncState(engine, SYNC_KEYS.lastError, message);
      void engine.flush();
      if (!opts.silent) toast(message, 'error');

      // Back off, but keep trying: 5s, 15s, 45s, then every ~2 minutes.
      attempt = Math.min(attempt + 1, 4);
      const delay = [5_000, 15_000, 45_000, 120_000, 120_000][attempt];
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void get().syncNow({ silent: true }), delay);
    }
  },

  schedule() {
    const engine = useDb.getState().engine;
    if (!engine || !isConfigured(engine) || applying) return;
    set({ pending: true });
    if (timer) clearTimeout(timer);
    // Coalesce a burst of edits into one round trip.
    timer = setTimeout(() => void get().syncNow({ silent: true }), 1500);
  },

  async pullEverything() {
    const engine = useDb.getState().engine;
    if (!engine) return;
    resetCursors(engine);
    await engine.flush();
    await get().syncNow();
  },
}));

/**
 * Wire the store to the database and the network.
 *
 * Syncs are driven by the engine's own change notifications rather than by
 * every call site remembering to ask, so a write can never silently skip the
 * Sheet. The `applying` guard stops a pull's writes from triggering a sync of
 * their own.
 */
export function startSync(): () => void {
  const engine = useDb.getState().engine;
  if (!engine) return () => {};

  useSync.getState().hydrate();

  const unsubscribe = engine.subscribe(() => {
    if (!applying) useSync.getState().schedule();
  });

  const onOnline = () => {
    useSync.setState({ status: isConfigured(engine) ? 'idle' : 'off' });
    void useSync.getState().syncNow({ silent: true });
  };
  const onOffline = () => {
    if (isConfigured(engine)) useSync.setState({ status: 'offline' });
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') void useSync.getState().syncNow({ silent: true });
  };

  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onVisible);

  // Catch up with anything that happened on another device while away.
  void useSync.getState().syncNow({ silent: true });

  return () => {
    unsubscribe();
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    document.removeEventListener('visibilitychange', onVisible);
    if (timer) clearTimeout(timer);
  };
}
