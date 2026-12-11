import type { Engine } from '../db/engine';
import type { WireCollection, WireDeletion, WireRecord } from './protocol';

/* Rows as they sit in SQLite, before any view joins. */
interface RecordRow {
  id: string;
  collection_id: string;
  type: 'in' | 'out';
  amount_minor: number;
  description: string;
  occurred_at: number;
  created_at: number;
  updated_at: number;
}

interface CollectionRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: 'prebuilt' | 'owned';
  sort_order: number;
  created_at: number;
  updated_at: number;
}

/** The dirty predicate: never sent, or changed since it was last sent. */
const DIRTY = '(synced_at IS NULL OR updated_at > synced_at)';

export function dirtyRecords(engine: Engine, limit = 2000): WireRecord[] {
  return engine
    .all<RecordRow>(
      `SELECT id, collection_id, type, amount_minor, description, occurred_at, created_at, updated_at
       FROM records WHERE ${DIRTY} ORDER BY updated_at ASC LIMIT :limit`,
      { ':limit': limit },
    )
    .map((r) => ({ ...r }));
}

export function dirtyCollections(engine: Engine, limit = 2000): WireCollection[] {
  return engine
    .all<CollectionRow>(
      `SELECT id, name, icon, color, kind, sort_order, created_at, updated_at
       FROM collections WHERE ${DIRTY} ORDER BY updated_at ASC LIMIT :limit`,
      { ':limit': limit },
    )
    .map((c) => ({ ...c }));
}

export function dirtyDeletions(engine: Engine, limit = 2000): WireDeletion[] {
  return engine.all<WireDeletion>(
    `SELECT entity, entity_id, deleted_at FROM deleted_rows
     WHERE synced = 0 ORDER BY deleted_at ASC LIMIT :limit`,
    { ':limit': limit },
  );
}

export function countDirty(engine: Engine): number {
  const r = engine.get<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM records WHERE ${DIRTY})
          + (SELECT COUNT(*) FROM collections WHERE ${DIRTY})
          + (SELECT COUNT(*) FROM deleted_rows WHERE synced = 0) AS n`,
  );
  return r?.n ?? 0;
}

/**
 * Mark exactly what the server accepted.
 *
 * `synced_at = updated_at` rather than `= now()`: if the row was edited again
 * while the request was in flight, updated_at has already moved past this
 * value and the row stays dirty, so the newer edit is sent next time instead
 * of being quietly marked clean.
 */
export function markRecordsSynced(engine: Engine, rows: WireRecord[]): void {
  for (const r of rows) {
    engine.run('UPDATE records SET synced_at = :at WHERE id = :id AND updated_at = :at', {
      ':at': r.updated_at,
      ':id': r.id,
    });
  }
}

export function markCollectionsSynced(engine: Engine, rows: WireCollection[]): void {
  for (const c of rows) {
    engine.run('UPDATE collections SET synced_at = :at WHERE id = :id AND updated_at = :at', {
      ':at': c.updated_at,
      ':id': c.id,
    });
  }
}

export function markDeletionsSynced(engine: Engine, rows: WireDeletion[]): void {
  for (const d of rows) {
    engine.run(
      'UPDATE deleted_rows SET synced = 1 WHERE entity = :e AND entity_id = :id AND deleted_at = :at',
      { ':e': d.entity, ':id': d.entity_id, ':at': d.deleted_at },
    );
  }
}

/** Forget every sync mark, so the next push re-sends the whole database. */
export function markAllDirty(engine: Engine): void {
  engine.run('UPDATE records SET synced_at = NULL');
  engine.run('UPDATE collections SET synced_at = NULL');
  engine.run('UPDATE deleted_rows SET synced = 0');
}

export function upsertRecordRow(engine: Engine, r: WireRecord): void {
  engine.run(
    `INSERT INTO records
       (id, collection_id, type, amount_minor, description, occurred_at, created_at, updated_at, synced_at)
     VALUES (:id, :cid, :type, :amount, :description, :occurredAt, :createdAt, :updatedAt, :updatedAt)
     ON CONFLICT(id) DO UPDATE SET
       collection_id = excluded.collection_id,
       type          = excluded.type,
       amount_minor  = excluded.amount_minor,
       description   = excluded.description,
       occurred_at   = excluded.occurred_at,
       updated_at    = excluded.updated_at,
       synced_at     = excluded.updated_at`,
    {
      ':id': r.id,
      ':cid': r.collection_id,
      ':type': r.type,
      ':amount': r.amount_minor,
      ':description': r.description,
      ':occurredAt': r.occurred_at,
      ':createdAt': r.created_at,
      ':updatedAt': r.updated_at,
    },
  );
}

export function upsertCollectionRow(engine: Engine, c: WireCollection): void {
  engine.run(
    `INSERT INTO collections (id, name, icon, color, kind, sort_order, created_at, updated_at, synced_at)
     VALUES (:id, :name, :icon, :color, :kind, :sortOrder, :createdAt, :updatedAt, :updatedAt)
     ON CONFLICT(id) DO UPDATE SET
       name       = excluded.name,
       icon       = excluded.icon,
       color      = excluded.color,
       kind       = excluded.kind,
       sort_order = excluded.sort_order,
       updated_at = excluded.updated_at,
       synced_at  = excluded.updated_at`,
    {
      ':id': c.id,
      ':name': c.name,
      ':icon': c.icon,
      ':color': c.color,
      ':kind': c.kind,
      ':sortOrder': c.sort_order,
      ':createdAt': c.created_at,
      ':updatedAt': c.updated_at,
    },
  );
}

export function localUpdatedAt(engine: Engine, table: 'records' | 'collections', id: string): number | null {
  const row = engine.get<{ updated_at: number }>(
    `SELECT updated_at FROM ${table} WHERE id = :id`,
    { ':id': id },
  );
  return row?.updated_at ?? null;
}

/** A name clash on pull would violate the unique index; rename rather than drop the row. */
export function freeCollectionName(engine: Engine, name: string, exceptId: string): string {
  let candidate = name;
  for (let n = 2; n < 50; n += 1) {
    const clash = engine.get<{ id: string }>(
      'SELECT id FROM collections WHERE name = :name COLLATE NOCASE AND id <> :id',
      { ':name': candidate, ':id': exceptId },
    );
    if (!clash) return candidate;
    candidate = `${name} (${n})`;
  }
  return `${name} (${exceptId.slice(-4)})`;
}
