/**
 * Versioned schema migrations.
 *
 * Each entry moves the schema forward exactly one version and is applied inside
 * a transaction. `PRAGMA user_version` on the SQLite file itself is the source
 * of truth, so an app upgrade picks up exactly where the device left off — the
 * same contract Room or Drift give you on native.
 */

export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly up: string;
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: /* sql */ `
      CREATE TABLE collections (
        id           TEXT    PRIMARY KEY,
        name         TEXT    NOT NULL,
        icon         TEXT    NOT NULL DEFAULT 'wallet',
        color        TEXT    NOT NULL DEFAULT 'cat-1',
        kind         TEXT    NOT NULL CHECK (kind IN ('prebuilt', 'owned')),
        sort_order   INTEGER NOT NULL DEFAULT 0,
        created_at   INTEGER NOT NULL,
        updated_at   INTEGER NOT NULL
      );

      CREATE UNIQUE INDEX idx_collections_name ON collections (name COLLATE NOCASE);

      CREATE TABLE records (
        id            TEXT    PRIMARY KEY,
        collection_id TEXT    NOT NULL REFERENCES collections (id) ON DELETE RESTRICT,
        type          TEXT    NOT NULL CHECK (type IN ('in', 'out')),
        amount_minor  INTEGER NOT NULL CHECK (amount_minor > 0),
        description   TEXT    NOT NULL,
        occurred_at   INTEGER NOT NULL,
        created_at    INTEGER NOT NULL,
        updated_at    INTEGER NOT NULL
      );

      CREATE INDEX idx_records_occurred   ON records (occurred_at DESC);
      CREATE INDEX idx_records_collection ON records (collection_id, occurred_at DESC);
      CREATE INDEX idx_records_type       ON records (type, occurred_at DESC);

      CREATE TABLE settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `,
  },
];

export const LATEST_VERSION = MIGRATIONS.reduce((max, m) => Math.max(max, m.version), 0);
