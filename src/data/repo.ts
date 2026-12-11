import type { Engine } from '../db/engine';
import { resolvePeriod, type Bucket } from '../domain/period';
import type {
  CatColor,
  CategorySlice,
  Collection,
  CollectionKind,
  CollectionWithStats,
  RecordFilter,
  RecordType,
  Totals,
  TxRecord,
  TxRecordView,
} from '../domain/types';
import { CAT_COLORS } from '../domain/types';

type SqlParams = Record<string, string | number>;

function uid(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return `${prefix}_${rand}`;
}

/* ---------------------------------------------------------------------------
 * The single source of truth for "which records does the current filter mean".
 *
 * Both the Recent Activity list and the Overview totals are built from THIS
 * function. That is deliberate: in the reference app the filter moved the list
 * but left the headline balance showing all-time numbers, so the two halves of
 * the screen disagreed. Sharing the predicate makes that class of bug
 * unrepresentable.
 * ------------------------------------------------------------------------- */
export function buildWhere(
  filter: RecordFilter,
  now: number = Date.now(),
): { sql: string; params: SqlParams } {
  const clauses: string[] = [];
  const params: SqlParams = {};

  const range = resolvePeriod(filter.period, now);
  if (range) {
    clauses.push('r.occurred_at >= :from AND r.occurred_at < :to');
    params[':from'] = range.from;
    params[':to'] = range.to;
  }

  if (filter.type !== 'all') {
    clauses.push('r.type = :type');
    params[':type'] = filter.type;
  }

  if (filter.collectionId) {
    clauses.push('r.collection_id = :collectionId');
    params[':collectionId'] = filter.collectionId;
  }

  return {
    sql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

function orderBy(filter: RecordFilter): string {
  // Whitelisted, never interpolated from user text.
  const dir = filter.sort === 'oldest' ? 'ASC' : 'DESC';
  return `ORDER BY r.occurred_at ${dir}, r.created_at ${dir}, r.id ${dir}`;
}

// ----- records ---------------------------------------------------------------

interface RecordRow {
  id: string;
  collection_id: string;
  type: RecordType;
  amount_minor: number;
  description: string;
  occurred_at: number;
  created_at: number;
  updated_at: number;
  collection_name: string;
  collection_icon: string;
  collection_color: string;
}

function toView(row: RecordRow): TxRecordView {
  return {
    id: row.id,
    collectionId: row.collection_id,
    type: row.type,
    amountMinor: row.amount_minor,
    description: row.description,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    collectionName: row.collection_name,
    collectionIcon: row.collection_icon,
    collectionColor: row.collection_color as CatColor,
  };
}

const RECORD_SELECT = /* sql */ `
  SELECT r.id, r.collection_id, r.type, r.amount_minor, r.description,
         r.occurred_at, r.created_at, r.updated_at,
         c.name AS collection_name, c.icon AS collection_icon, c.color AS collection_color
  FROM records r
  JOIN collections c ON c.id = r.collection_id
`;

export function listRecords(
  engine: Engine,
  filter: RecordFilter,
  opts: { limit?: number; offset?: number; now?: number } = {},
): TxRecordView[] {
  const { sql: where, params } = buildWhere(filter, opts.now);
  const limit = opts.limit ?? 50;
  const offset = opts.offset ?? 0;
  const rows = engine.all<RecordRow>(
    `${RECORD_SELECT} ${where} ${orderBy(filter)} LIMIT :limit OFFSET :offset`,
    { ...params, ':limit': limit, ':offset': offset },
  );
  return rows.map(toView);
}

export function countRecords(engine: Engine, filter: RecordFilter, now?: number): number {
  const { sql: where, params } = buildWhere(filter, now);
  const row = engine.get<{ n: number }>(
    `SELECT COUNT(*) AS n FROM records r ${where}`,
    params,
  );
  return row?.n ?? 0;
}

export function getRecord(engine: Engine, id: string): TxRecordView | null {
  const row = engine.get<RecordRow>(`${RECORD_SELECT} WHERE r.id = :id`, { ':id': id });
  return row ? toView(row) : null;
}

/**
 * Totals for exactly the slice the filter describes.
 *
 * Note it ignores `filter.type` for the cash-in / cash-out split — a Cash Out
 * filter should narrow which rows you *see*, while the tiles still report both
 * sides of the same period, otherwise one tile silently reads zero. The period
 * and collection parts of the filter do apply.
 */
export function totals(engine: Engine, filter: RecordFilter, now?: number): Totals {
  const scoped: RecordFilter = { ...filter, type: 'all' };
  const { sql: where, params } = buildWhere(scoped, now);
  const row = engine.get<{ cash_in: number; cash_out: number; n: number }>(
    /* sql */ `
      SELECT
        COALESCE(SUM(CASE WHEN r.type = 'in'  THEN r.amount_minor ELSE 0 END), 0) AS cash_in,
        COALESCE(SUM(CASE WHEN r.type = 'out' THEN r.amount_minor ELSE 0 END), 0) AS cash_out,
        COUNT(*) AS n
      FROM records r ${where}
    `,
    params,
  );
  const cashIn = row?.cash_in ?? 0;
  const cashOut = row?.cash_out ?? 0;
  return { cashIn, cashOut, net: cashIn - cashOut, count: row?.n ?? 0 };
}

export interface NewRecord {
  collectionId: string;
  type: RecordType;
  amountMinor: number;
  description: string;
  occurredAt: number;
}

export function createRecord(engine: Engine, input: NewRecord): string {
  const id = uid('rec');
  const now = Date.now();
  engine.run(
    /* sql */ `
      INSERT INTO records (id, collection_id, type, amount_minor, description, occurred_at, created_at, updated_at)
      VALUES (:id, :collectionId, :type, :amount, :description, :occurredAt, :now, :now)
    `,
    {
      ':id': id,
      ':collectionId': input.collectionId,
      ':type': input.type,
      ':amount': input.amountMinor,
      ':description': input.description.trim(),
      ':occurredAt': input.occurredAt,
      ':now': now,
    },
  );
  return id;
}

export function updateRecord(engine: Engine, id: string, input: NewRecord): void {
  engine.run(
    /* sql */ `
      UPDATE records
         SET collection_id = :collectionId,
             type          = :type,
             amount_minor  = :amount,
             description   = :description,
             occurred_at   = :occurredAt,
             updated_at    = :now
       WHERE id = :id
    `,
    {
      ':id': id,
      ':collectionId': input.collectionId,
      ':type': input.type,
      ':amount': input.amountMinor,
      ':description': input.description.trim(),
      ':occurredAt': input.occurredAt,
      ':now': Date.now(),
    },
  );
}

export function deleteRecord(engine: Engine, id: string): TxRecordView | null {
  const existing = getRecord(engine, id);
  if (!existing) return null;
  engine.tx(() => {
    engine.run('DELETE FROM records WHERE id = :id', { ':id': id });
    tombstone(engine, 'record', id);
  });
  return existing;
}

/** Re-insert a deleted record with its original id — powers Undo on the toast. */
export function restoreRecord(engine: Engine, record: TxRecord): void {
  engine.tx(() => {
    restoreRecordRow(engine, record);
    // Clear the tombstone, or the next sync would delete it again.
    untombstone(engine, 'record', record.id);
  });
}

function restoreRecordRow(engine: Engine, record: TxRecord): void {
  engine.run(
    /* sql */ `
      INSERT OR REPLACE INTO records
        (id, collection_id, type, amount_minor, description, occurred_at, created_at, updated_at)
      VALUES (:id, :collectionId, :type, :amount, :description, :occurredAt, :createdAt, :updatedAt)
    `,
    {
      ':id': record.id,
      ':collectionId': record.collectionId,
      ':type': record.type,
      ':amount': record.amountMinor,
      ':description': record.description,
      ':occurredAt': record.occurredAt,
      ':createdAt': record.createdAt,
      ':updatedAt': record.updatedAt,
    },
  );
}

// ----- tombstones ------------------------------------------------------------

export type SyncEntity = 'record' | 'collection';

/**
 * Note that a row was deleted.
 *
 * Rows are still hard-deleted from their own table, so nothing elsewhere in
 * the app has to remember to filter them out. This log exists purely so a
 * delete can travel to the Sheet and on to another device — without it, the
 * next pull would hand the deleted row straight back.
 */
export function tombstone(engine: Engine, entity: SyncEntity, id: string, at = Date.now()): void {
  engine.run(
    `INSERT INTO deleted_rows (entity, entity_id, deleted_at) VALUES (:e, :id, :at)
     ON CONFLICT(entity, entity_id) DO UPDATE SET deleted_at = excluded.deleted_at`,
    { ':e': entity, ':id': id, ':at': at },
  );
}

export function untombstone(engine: Engine, entity: SyncEntity, id: string): void {
  engine.run('DELETE FROM deleted_rows WHERE entity = :e AND entity_id = :id', {
    ':e': entity,
    ':id': id,
  });
}

export function isTombstoned(engine: Engine, entity: SyncEntity, id: string): number | null {
  const row = engine.get<{ deleted_at: number }>(
    'SELECT deleted_at FROM deleted_rows WHERE entity = :e AND entity_id = :id',
    { ':e': entity, ':id': id },
  );
  return row?.deleted_at ?? null;
}

// ----- analysis --------------------------------------------------------------

/** Spend (or income) grouped by collection, largest first. */
export function categoryBreakdown(
  engine: Engine,
  filter: RecordFilter,
  type: RecordType,
  now?: number,
): CategorySlice[] {
  const { sql: where, params } = buildWhere({ ...filter, type: 'all' }, now);
  const extra = where ? `${where} AND r.type = :btype` : 'WHERE r.type = :btype';

  const rows = engine.all<{
    collection_id: string;
    name: string;
    color: string;
    icon: string;
    amount: number;
  }>(
    /* sql */ `
      SELECT r.collection_id, c.name, c.color, c.icon, SUM(r.amount_minor) AS amount
      FROM records r
      JOIN collections c ON c.id = r.collection_id
      ${extra}
      GROUP BY r.collection_id
      ORDER BY amount DESC
    `,
    { ...params, ':btype': type },
  );

  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  return rows.map((r) => ({
    collectionId: r.collection_id,
    name: r.name,
    color: r.color as CatColor,
    icon: r.icon,
    amount: r.amount,
    share: total > 0 ? r.amount / total : 0,
  }));
}

export interface BucketPoint {
  bucket: Bucket;
  cashIn: number;
  cashOut: number;
}

/**
 * Sum each chart bucket.
 *
 * Bucket edges are computed in JS because they are calendar-aware (month
 * lengths, DST) in the device's own time zone — something SQLite's strftime
 * cannot do without baking in an offset that breaks twice a year.
 */
export function bucketSeries(
  engine: Engine,
  filter: RecordFilter,
  buckets: Bucket[],
  now?: number,
): BucketPoint[] {
  const points: BucketPoint[] = buckets.map((bucket) => ({ bucket, cashIn: 0, cashOut: 0 }));
  if (buckets.length === 0) return points;

  const { sql: where, params } = buildWhere({ ...filter, type: 'all' }, now);
  const rows = engine.all<{ occurred_at: number; type: RecordType; amount_minor: number }>(
    `SELECT r.occurred_at, r.type, r.amount_minor FROM records r ${where}`,
    params,
  );

  const edges = buckets.map((b) => b.from);
  for (const row of rows) {
    // Binary search for the bucket whose [from, to) contains this timestamp.
    let lo = 0;
    let hi = edges.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (edges[mid] <= row.occurred_at) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (found < 0 || row.occurred_at >= buckets[found].to) continue;
    if (row.type === 'in') points[found].cashIn += row.amount_minor;
    else points[found].cashOut += row.amount_minor;
  }

  return points;
}

/** Earliest and latest activity — used to frame the "All time" chart. */
export function activityBounds(engine: Engine, collectionId?: string | null): { from: number; to: number } | null {
  const row = engine.get<{ lo: number | null; hi: number | null }>(
    collectionId
      ? 'SELECT MIN(occurred_at) AS lo, MAX(occurred_at) AS hi FROM records WHERE collection_id = :cid'
      : 'SELECT MIN(occurred_at) AS lo, MAX(occurred_at) AS hi FROM records',
    collectionId ? { ':cid': collectionId } : undefined,
  );
  if (!row || row.lo == null || row.hi == null) return null;
  return { from: row.lo, to: row.hi };
}

// ----- collections -----------------------------------------------------------

interface CollectionRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: CollectionKind;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

function toCollection(row: CollectionRow): Collection {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color as CatColor,
    kind: row.kind,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listCollections(engine: Engine, kind?: CollectionKind): Collection[] {
  const rows = engine.all<CollectionRow>(
    `SELECT * FROM collections ${kind ? 'WHERE kind = :kind' : ''} ORDER BY sort_order ASC, name COLLATE NOCASE ASC`,
    kind ? { ':kind': kind } : undefined,
  );
  return rows.map(toCollection);
}

/**
 * Collections with their stats, scoped by the same filter as everything else,
 * so the Collections tab honours the active period too.
 */
export function listCollectionsWithStats(
  engine: Engine,
  filter: RecordFilter,
  kind?: CollectionKind,
  now?: number,
): CollectionWithStats[] {
  const range = resolvePeriod(filter.period, now);
  const params: SqlParams = {};
  const joinClauses: string[] = ['r.collection_id = c.id'];
  if (range) {
    joinClauses.push('r.occurred_at >= :from AND r.occurred_at < :to');
    params[':from'] = range.from;
    params[':to'] = range.to;
  }
  if (kind) params[':kind'] = kind;

  const rows = engine.all<CollectionRow & { record_count: number; cash_in: number; cash_out: number }>(
    /* sql */ `
      SELECT c.*,
             COUNT(r.id) AS record_count,
             COALESCE(SUM(CASE WHEN r.type = 'in'  THEN r.amount_minor ELSE 0 END), 0) AS cash_in,
             COALESCE(SUM(CASE WHEN r.type = 'out' THEN r.amount_minor ELSE 0 END), 0) AS cash_out
      FROM collections c
      LEFT JOIN records r ON ${joinClauses.join(' AND ')}
      ${kind ? 'WHERE c.kind = :kind' : ''}
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.name COLLATE NOCASE ASC
    `,
    params,
  );

  return rows.map((row) => ({
    ...toCollection(row),
    recordCount: row.record_count,
    cashIn: row.cash_in,
    cashOut: row.cash_out,
    net: row.cash_in - row.cash_out,
  }));
}

export function getCollection(engine: Engine, id: string): Collection | null {
  const row = engine.get<CollectionRow>('SELECT * FROM collections WHERE id = :id', { ':id': id });
  return row ? toCollection(row) : null;
}

export class DuplicateCollectionError extends Error {
  constructor(name: string) {
    super(`A collection called “${name}” already exists.`);
    this.name = 'DuplicateCollectionError';
  }
}

export class CollectionInUseError extends Error {
  constructor(public readonly count: number) {
    super(`This collection still holds ${count} record${count === 1 ? '' : 's'}.`);
    this.name = 'CollectionInUseError';
  }
}

function nameTaken(engine: Engine, name: string, exceptId?: string): boolean {
  const row = engine.get<{ id: string }>(
    `SELECT id FROM collections WHERE name = :name COLLATE NOCASE ${exceptId ? 'AND id <> :id' : ''}`,
    exceptId ? { ':name': name.trim(), ':id': exceptId } : { ':name': name.trim() },
  );
  return row != null;
}

export function createCollection(
  engine: Engine,
  input: { name: string; icon: string; color: CatColor; kind?: CollectionKind; id?: string },
): string {
  const name = input.name.trim();
  if (nameTaken(engine, name)) throw new DuplicateCollectionError(name);

  // Built-in collections pass their own fixed id so every device agrees.
  const id = input.id ?? uid('col');
  const now = Date.now();
  const next = engine.get<{ n: number }>('SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM collections');
  engine.run(
    /* sql */ `
      INSERT INTO collections (id, name, icon, color, kind, sort_order, created_at, updated_at)
      VALUES (:id, :name, :icon, :color, :kind, :sortOrder, :now, :now)
    `,
    {
      ':id': id,
      ':name': name,
      ':icon': input.icon,
      ':color': input.color,
      ':kind': input.kind ?? 'owned',
      ':sortOrder': next?.n ?? 1,
      ':now': now,
    },
  );
  return id;
}

export function updateCollection(
  engine: Engine,
  id: string,
  input: { name: string; icon: string; color: CatColor },
): void {
  const name = input.name.trim();
  if (nameTaken(engine, name, id)) throw new DuplicateCollectionError(name);
  engine.run(
    /* sql */ `
      UPDATE collections SET name = :name, icon = :icon, color = :color, updated_at = :now WHERE id = :id
    `,
    { ':id': id, ':name': name, ':icon': input.icon, ':color': input.color, ':now': Date.now() },
  );
}

export function deleteCollection(engine: Engine, id: string): void {
  const row = engine.get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM records WHERE collection_id = :id',
    { ':id': id },
  );
  if ((row?.n ?? 0) > 0) throw new CollectionInUseError(row!.n);
  engine.tx(() => {
    engine.run('DELETE FROM collections WHERE id = :id', { ':id': id });
    tombstone(engine, 'collection', id);
  });
}

/**
 * Pick the palette slot for a new collection: the least-used one, earliest in
 * the fixed order on a tie. That hands out a fresh hue while any remain, and
 * once they are all spoken for it spreads the collisions evenly instead of
 * piling every new collection onto the same colour.
 */
export function suggestColor(engine: Engine): CatColor {
  const counts = new Map<CatColor, number>(CAT_COLORS.map((c) => [c, 0]));
  for (const row of engine.all<{ color: string }>('SELECT color FROM collections')) {
    const c = row.color as CatColor;
    if (counts.has(c)) counts.set(c, counts.get(c)! + 1);
  }
  let best = CAT_COLORS[0];
  for (const colour of CAT_COLORS) {
    if (counts.get(colour)! < counts.get(best)!) best = colour;
  }
  return best;
}

// ----- settings --------------------------------------------------------------

export function getSetting(engine: Engine, key: string): string | null {
  const row = engine.get<{ value: string }>('SELECT value FROM settings WHERE key = :key', { ':key': key });
  return row?.value ?? null;
}

export function setSetting(engine: Engine, key: string, value: string): void {
  engine.run(
    'INSERT INTO settings (key, value) VALUES (:key, :value) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    { ':key': key, ':value': value },
  );
}

// ----- sync state ------------------------------------------------------------

export function getSyncState(engine: Engine, key: string): string | null {
  const row = engine.get<{ value: string }>('SELECT value FROM sync_state WHERE key = :key', {
    ':key': key,
  });
  return row?.value ?? null;
}

export function setSyncState(engine: Engine, key: string, value: string): void {
  engine.run(
    'INSERT INTO sync_state (key, value) VALUES (:key, :value) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    { ':key': key, ':value': value },
  );
}

export function clearSyncState(engine: Engine): void {
  engine.run('DELETE FROM sync_state');
}

export function allSyncState(engine: Engine): Record<string, string> {
  const rows = engine.all<{ key: string; value: string }>('SELECT key, value FROM sync_state');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function allSettings(engine: Engine): Record<string, string> {
  const rows = engine.all<{ key: string; value: string }>('SELECT key, value FROM settings');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
