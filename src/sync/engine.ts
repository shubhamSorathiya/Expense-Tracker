import type { Engine } from '../db/engine';
import { getSyncState, isTombstoned, setSyncState, tombstone, untombstone } from '../data/repo';
import {
  PROTOCOL_VERSION,
  SYNC_KEYS,
  type PullResult,
  type PushResult,
  type SyncRequest,
  type SyncResponse,
} from './protocol';
import {
  countDirty,
  dirtyCollections,
  dirtyDeletions,
  dirtyRecords,
  freeCollectionName,
  localUpdatedAt,
  markAllDirty,
  markCollectionsSynced,
  markDeletionsSynced,
  markRecordsSynced,
  upsertCollectionRow,
  upsertRecordRow,
} from './mapping';

export type Transport = (request: SyncRequest) => Promise<SyncResponse>;

export interface SyncCounts {
  records: number;
  collections: number;
  deletions: number;
}

export interface SyncOutcome {
  at: number;
  pushed: SyncCounts;
  pulled: SyncCounts;
  skipped: { stale: number; locallyDeleted: number; orphan: number; failed: number };
}

export class SyncError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = 'SyncError';
  }
}

const num = (engine: Engine, key: string): number => Number(getSyncState(engine, key) ?? 0) || 0;

function credentials(engine: Engine): { endpoint: string; secret: string } {
  const endpoint = getSyncState(engine, SYNC_KEYS.endpoint);
  const secret = getSyncState(engine, SYNC_KEYS.secret);
  if (!endpoint) throw new SyncError('No Google Sheet is connected yet.', 'not_configured');
  return { endpoint, secret: secret ?? '' };
}

export function isConfigured(engine: Engine): boolean {
  return Boolean(getSyncState(engine, SYNC_KEYS.endpoint)) &&
    getSyncState(engine, SYNC_KEYS.enabled) !== '0';
}

/**
 * Apply everything a pull returned.
 *
 * Conflicts resolve last-write-wins on `updated_at`, with one addition: a
 * local tombstone beats an incoming row of the same age or older. Without
 * that rule a record you deleted on your phone would be resurrected by the
 * copy still sitting in the Sheet, every single sync.
 *
 * The whole pull runs in one transaction — one disk write, one re-render —
 * but each row is guarded individually, so a single malformed row is skipped
 * rather than discarding the entire batch.
 */
export function applyPull(engine: Engine, result: PullResult): SyncOutcome['pulled'] & {
  skipped: SyncOutcome['skipped'];
  maxSeen: number;
} {
  const pulled: SyncCounts = { records: 0, collections: 0, deletions: 0 };
  const skipped = { stale: 0, locallyDeleted: 0, orphan: 0, failed: 0 };
  let maxSeen = 0;

  engine.tx(() => {
    // Collections first: a record cannot be inserted before the collection it
    // points at exists.
    for (const c of result.collections) {
      maxSeen = Math.max(maxSeen, c.updated_at);
      try {
        const grave = isTombstoned(engine, 'collection', c.id);
        if (grave !== null && grave >= c.updated_at) {
          skipped.locallyDeleted += 1;
          continue;
        }
        const local = localUpdatedAt(engine, 'collections', c.id);
        if (local !== null && local >= c.updated_at) {
          skipped.stale += 1;
          continue;
        }
        upsertCollectionRow(engine, { ...c, name: freeCollectionName(engine, c.name, c.id) });
        untombstone(engine, 'collection', c.id);
        pulled.collections += 1;
      } catch {
        skipped.failed += 1;
      }
    }

    for (const r of result.records) {
      maxSeen = Math.max(maxSeen, r.updated_at);
      try {
        const grave = isTombstoned(engine, 'record', r.id);
        if (grave !== null && grave >= r.updated_at) {
          skipped.locallyDeleted += 1;
          continue;
        }
        const local = localUpdatedAt(engine, 'records', r.id);
        if (local !== null && local >= r.updated_at) {
          skipped.stale += 1;
          continue;
        }
        if (localUpdatedAt(engine, 'collections', r.collection_id) === null) {
          // Its collection has not arrived yet; a later sync will carry it.
          skipped.orphan += 1;
          continue;
        }
        upsertRecordRow(engine, r);
        untombstone(engine, 'record', r.id);
        pulled.records += 1;
      } catch {
        skipped.failed += 1;
      }
    }

    // Record deletions before collection deletions, or the foreign key would
    // refuse to drop a collection that still holds rows.
    const ordered = [...result.deletions].sort((a, b) =>
      a.entity === b.entity ? 0 : a.entity === 'record' ? -1 : 1,
    );

    for (const d of ordered) {
      maxSeen = Math.max(maxSeen, d.deleted_at);
      try {
        const table = d.entity === 'record' ? 'records' : 'collections';
        const local = localUpdatedAt(engine, table, d.entity_id);
        if (local !== null && local > d.deleted_at) {
          // Edited here after it was deleted there: the edit wins.
          skipped.stale += 1;
          continue;
        }
        if (local !== null) {
          engine.run(`DELETE FROM ${table} WHERE id = :id`, { ':id': d.entity_id });
        }
        tombstone(engine, d.entity, d.entity_id, d.deleted_at);
        pulled.deletions += 1;
      } catch {
        skipped.failed += 1;
      }
    }
  });

  return { ...pulled, skipped, maxSeen };
}

/**
 * One full cycle: push local changes, then pull remote ones.
 *
 * Push goes first so that a row changed here is never overwritten by an older
 * copy coming back the other way in the same cycle.
 */
export async function runSync(engine: Engine, transport: Transport): Promise<SyncOutcome> {
  const { secret } = credentials(engine);
  const at = Date.now();

  const pushed: SyncCounts = { records: 0, collections: 0, deletions: 0 };
  let skipped: SyncOutcome['skipped'] = { stale: 0, locallyDeleted: 0, orphan: 0, failed: 0 };
  const pulled: SyncCounts = { records: 0, collections: 0, deletions: 0 };

  // ---- push ---------------------------------------------------------------
  // Which rows need sending is a property of the rows themselves, not of a
  // clock reading, so there is no push cursor to drift or double-send.
  const records = dirtyRecords(engine);
  const collections = dirtyCollections(engine);
  const deletions = dirtyDeletions(engine);

  if (records.length > 0 || collections.length > 0 || deletions.length > 0) {
    const response = await transport({
      v: PROTOCOL_VERSION,
      secret,
      op: 'push',
      records,
      collections,
      deletions,
    });
    if (!response.ok) throw new SyncError(response.error, response.code);

    const res = response as PushResult;
    pushed.records = res.written.records;
    pushed.collections = res.written.collections;
    pushed.deletions = res.written.deletions;

    engine.tx(() => {
      markRecordsSynced(engine, records);
      markCollectionsSynced(engine, collections);
      markDeletionsSynced(engine, deletions);
    });
  }

  // ---- pull ---------------------------------------------------------------
  const pullCursor = num(engine, SYNC_KEYS.pullCursor);
  const pullResponse = await transport({
    v: PROTOCOL_VERSION,
    secret,
    op: 'pull',
    since: pullCursor,
  });
  if (!pullResponse.ok) throw new SyncError(pullResponse.error, pullResponse.code);

  const result = pullResponse as PullResult;
  const applied = applyPull(engine, result);
  pulled.records = applied.records;
  pulled.collections = applied.collections;
  pulled.deletions = applied.deletions;
  skipped = applied.skipped;

  if (applied.maxSeen > 0) {
    setSyncState(engine, SYNC_KEYS.pullCursor, String(Math.max(pullCursor, applied.maxSeen)));
  }
  // Nothing more is needed to stop an echo: rows written by applyPull are
  // marked synced as they land, so they are never dirty to begin with.

  setSyncState(engine, SYNC_KEYS.lastSyncAt, String(at));
  setSyncState(engine, SYNC_KEYS.lastError, '');

  return { at, pushed, pulled, skipped };
}

/**
 * Start over: re-read the whole Sheet and re-send everything held here.
 * Used when connecting a Sheet for the first time, and by "Re-sync
 * everything" when the two sides are suspected of having drifted.
 */
export function resetCursors(engine: Engine): void {
  engine.tx(() => {
    setSyncState(engine, SYNC_KEYS.pullCursor, '0');
    markAllDirty(engine);
  });
}

/** How many local changes are still waiting to reach the Sheet. */
export function pendingCount(engine: Engine): number {
  return countDirty(engine);
}
