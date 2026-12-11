import initSqlJs, { type Database as SqlJsDatabase, type SqlJsStatic, type SqlValue } from 'sql.js';
import { MIGRATIONS, LATEST_VERSION } from './migrations';
import type { PersistenceAdapter } from './persistence';

export type Params = Record<string, SqlValue> | SqlValue[];
type Row = Record<string, SqlValue>;

let sqlJs: SqlJsStatic | null = null;

async function loadSqlJs(): Promise<SqlJsStatic> {
  if (sqlJs) return sqlJs;
  // Vite rewrites this to a hashed, cache-busted URL and the service worker
  // precaches it, so the engine is available offline after first load.
  const wasmUrl = (await import('sql.js/dist/sql-wasm.wasm?url')).default;
  sqlJs = await initSqlJs({ locateFile: () => wasmUrl });
  return sqlJs;
}

/** Node/test entry point: load the wasm straight off disk. */
export async function loadSqlJsFromPath(file: string): Promise<SqlJsStatic> {
  if (sqlJs) return sqlJs;
  sqlJs = await initSqlJs({ locateFile: () => file });
  return sqlJs;
}

export class Engine {
  private readonly db: SqlJsDatabase;
  private readonly adapter: PersistenceAdapter;
  private saving: Promise<void> | null = null;
  private dirty = false;
  private txDepth = 0;
  private listeners = new Set<() => void>();

  private constructor(db: SqlJsDatabase, adapter: PersistenceAdapter) {
    this.db = db;
    this.adapter = adapter;
  }

  static async open(adapter: PersistenceAdapter, sql?: SqlJsStatic): Promise<Engine> {
    const SQL = sql ?? (await loadSqlJs());
    const existing = await adapter.load();
    const db = existing ? new SQL.Database(existing) : new SQL.Database();

    db.run('PRAGMA foreign_keys = ON;');

    const engine = new Engine(db, adapter);
    engine.migrate();
    if (!existing) await engine.flush();
    return engine;
  }

  // ----- schema -------------------------------------------------------------

  private get userVersion(): number {
    const r = this.get<{ user_version: number }>('PRAGMA user_version');
    return r?.user_version ?? 0;
  }

  private migrate(): void {
    const from = this.userVersion;
    if (from >= LATEST_VERSION) return;

    const pending = MIGRATIONS.filter((m) => m.version > from).sort((a, b) => a.version - b.version);
    for (const migration of pending) {
      this.db.run('BEGIN');
      try {
        this.db.run(migration.up);
        // user_version does not accept bound parameters.
        this.db.run(`PRAGMA user_version = ${migration.version}`);
        this.db.run('COMMIT');
      } catch (error) {
        this.db.run('ROLLBACK');
        throw new Error(
          `Migration ${migration.version} (${migration.name}) failed: ${(error as Error).message}`,
        );
      }
    }
    this.markDirty();
  }

  // ----- queries ------------------------------------------------------------

  all<T = Row>(sql: string, params?: Params): T[] {
    const stmt = this.db.prepare(sql);
    try {
      if (params) stmt.bind(params as never);
      const out: T[] = [];
      while (stmt.step()) out.push(stmt.getAsObject() as T);
      return out;
    } finally {
      stmt.free();
    }
  }

  get<T = Row>(sql: string, params?: Params): T | null {
    const rows = this.all<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  run(sql: string, params?: Params): void {
    this.db.run(sql, params as never);
    this.markDirty();
  }

  /**
   * Run `fn` atomically.
   *
   * Re-entrant: a nested call joins the transaction already in progress
   * rather than issuing a second BEGIN, which SQLite rejects outright. That
   * matters because repository functions compose — deleting a record opens a
   * transaction to write its tombstone, and a caller is free to wrap that in
   * a transaction of its own.
   *
   * An inner failure still aborts the whole outer transaction, which is the
   * semantic you want: a half-applied batch is worse than none.
   *
   * Writes inside the transaction neither persist nor notify until the
   * outermost one commits, so seeding three hundred records costs one image
   * write and one React render, not three hundred of each.
   */
  tx<T>(fn: () => T): T {
    const outermost = this.txDepth === 0;
    if (outermost) this.db.run('BEGIN');
    this.txDepth += 1;

    let result: T;
    try {
      result = fn();
    } catch (error) {
      this.txDepth -= 1;
      if (outermost) this.db.run('ROLLBACK');
      throw error;
    }

    this.txDepth -= 1;
    if (outermost) {
      this.db.run('COMMIT');
      this.markDirty();
    }
    return result;
  }

  // ----- persistence --------------------------------------------------------

  export(): Uint8Array {
    return this.db.export();
  }

  private markDirty(): void {
    this.dirty = true;
    // Inside a transaction, wait for the commit.
    if (this.txDepth > 0) return;
    this.emit();
    // Persist straight away rather than on a timer. A debounce means a window
    // in which a committed transaction exists only in memory, and an app that
    // is closed or reloaded inside that window loses the write — not an
    // acceptable trade for a ledger. Bursts are already coalesced by `tx`,
    // and `flush` collapses overlapping saves on its own.
    void this.flush();
  }

  /** Force the current image to disk. Safe to call concurrently. */
  async flush(): Promise<void> {
    if (!this.dirty) return this.saving ?? Promise.resolve();
    if (this.saving) {
      await this.saving;
      return this.flush();
    }
    this.dirty = false;
    const bytes = this.db.export();
    this.saving = this.adapter
      .save(bytes)
      .catch((error) => {
        this.dirty = true;
        throw error;
      })
      .finally(() => {
        this.saving = null;
      });
    return this.saving;
  }

  async wipe(): Promise<void> {
    this.db.run('DELETE FROM records');
    this.db.run('DELETE FROM collections');
    this.db.run('DELETE FROM settings');
    this.markDirty();
    await this.flush();
  }

  close(): void {
    this.db.close();
    this.listeners.clear();
  }

  // ----- change notification -------------------------------------------------

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
