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

  {
    version: 2,
    name: 'sync_support',
    up: /* sql */ `
      -- Tombstones.
      --
      -- Deletes stay hard deletes in 'records' and 'collections', so every
      -- existing query is untouched and can never accidentally count a
      -- deleted row. The fact of the deletion is logged here instead, which
      -- is all a sync needs: without it, a record deleted on the phone would
      -- simply be handed back by the next pull.
      CREATE TABLE deleted_rows (
        entity     TEXT    NOT NULL CHECK (entity IN ('record', 'collection')),
        entity_id  TEXT    NOT NULL,
        deleted_at INTEGER NOT NULL,
        synced     INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (entity, entity_id)
      );

      CREATE INDEX idx_deleted_rows_at ON deleted_rows (deleted_at);

      -- Per-row sync marks.
      --
      -- A row is "dirty" when synced_at is null or older than updated_at, so
      -- push asks the data itself what still needs sending. A high-water
      -- cursor cannot express that precisely: with a > comparison a row
      -- written in the same millisecond as the cursor is skipped forever,
      -- and with >= the boundary row is re-sent on every single sync.
      ALTER TABLE records     ADD COLUMN synced_at INTEGER;
      ALTER TABLE collections ADD COLUMN synced_at INTEGER;

      -- Sync bookkeeping: endpoint, shared secret and the push/pull cursors.
      CREATE TABLE sync_state (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE INDEX idx_records_synced     ON records (synced_at);
      CREATE INDEX idx_collections_synced ON collections (synced_at);
    `,
  },
  {
    version: 3,
    name: 'stable_builtin_collection_ids',
    up: /* sql */ `
      -- Give the seven built-in collections the same id on every device.
      --
      -- They used to get a random id per install, so two devices sharing a
      -- Sheet saw each other's "Food & Dining" as two different collections,
      -- collided on the unique name index, and ended up with a duplicate
      -- named "Food & Dining (2)". Fixed ids remove the collision entirely.
      --
      -- Records have to follow their collection to its new id. Changing a
      -- parent key out from under a foreign key is only legal if the check
      -- is postponed to COMMIT, by which point both sides agree again.
      PRAGMA defer_foreign_keys = ON;

      -- Food & Dining
      UPDATE records SET collection_id = 'col_builtin_food'
       WHERE collection_id IN (
               SELECT id FROM collections
                WHERE kind = 'prebuilt' AND name = 'Food & Dining' AND id <> 'col_builtin_food')
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_food');

      UPDATE collections SET id = 'col_builtin_food', synced_at = NULL
       WHERE kind = 'prebuilt' AND name = 'Food & Dining' AND id <> 'col_builtin_food'
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_food');

      -- Transport & Logistics
      UPDATE records SET collection_id = 'col_builtin_transport'
       WHERE collection_id IN (
               SELECT id FROM collections
                WHERE kind = 'prebuilt' AND name = 'Transport & Logistics' AND id <> 'col_builtin_transport')
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_transport');

      UPDATE collections SET id = 'col_builtin_transport', synced_at = NULL
       WHERE kind = 'prebuilt' AND name = 'Transport & Logistics' AND id <> 'col_builtin_transport'
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_transport');

      -- Rent
      UPDATE records SET collection_id = 'col_builtin_rent'
       WHERE collection_id IN (
               SELECT id FROM collections
                WHERE kind = 'prebuilt' AND name = 'Rent' AND id <> 'col_builtin_rent')
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_rent');

      UPDATE collections SET id = 'col_builtin_rent', synced_at = NULL
       WHERE kind = 'prebuilt' AND name = 'Rent' AND id <> 'col_builtin_rent'
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_rent');

      -- Health & Care
      UPDATE records SET collection_id = 'col_builtin_health'
       WHERE collection_id IN (
               SELECT id FROM collections
                WHERE kind = 'prebuilt' AND name = 'Health & Care' AND id <> 'col_builtin_health')
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_health');

      UPDATE collections SET id = 'col_builtin_health', synced_at = NULL
       WHERE kind = 'prebuilt' AND name = 'Health & Care' AND id <> 'col_builtin_health'
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_health');

      -- Entertainment & Leisure
      UPDATE records SET collection_id = 'col_builtin_entertainment'
       WHERE collection_id IN (
               SELECT id FROM collections
                WHERE kind = 'prebuilt' AND name = 'Entertainment & Leisure' AND id <> 'col_builtin_entertainment')
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_entertainment');

      UPDATE collections SET id = 'col_builtin_entertainment', synced_at = NULL
       WHERE kind = 'prebuilt' AND name = 'Entertainment & Leisure' AND id <> 'col_builtin_entertainment'
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_entertainment');

      -- Salary & Income
      UPDATE records SET collection_id = 'col_builtin_salary'
       WHERE collection_id IN (
               SELECT id FROM collections
                WHERE kind = 'prebuilt' AND name = 'Salary & Income' AND id <> 'col_builtin_salary')
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_salary');

      UPDATE collections SET id = 'col_builtin_salary', synced_at = NULL
       WHERE kind = 'prebuilt' AND name = 'Salary & Income' AND id <> 'col_builtin_salary'
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_salary');

      -- General
      UPDATE records SET collection_id = 'col_builtin_general'
       WHERE collection_id IN (
               SELECT id FROM collections
                WHERE kind = 'prebuilt' AND name = 'General' AND id <> 'col_builtin_general')
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_general');

      UPDATE collections SET id = 'col_builtin_general', synced_at = NULL
       WHERE kind = 'prebuilt' AND name = 'General' AND id <> 'col_builtin_general'
         AND NOT EXISTS (SELECT 1 FROM collections WHERE id = 'col_builtin_general');

      -- Anything remapped must be re-sent under its new id.
      UPDATE records SET synced_at = NULL
       WHERE collection_id LIKE 'col_builtin_%';
    `,
  },
];

export const LATEST_VERSION = MIGRATIONS.reduce((max, m) => Math.max(max, m.version), 0);
