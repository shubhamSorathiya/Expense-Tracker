import { beforeEach, describe, expect, it } from 'vitest';
import type { Engine } from '../db/engine';
import { freshEngine } from '../test/helpers';
import {
  createCollection,
  createRecord,
  deleteRecord,
  deleteCollection,
  getRecord,
  listCollections,
  listRecords,
  setSyncState,
  updateRecord,
} from '../data/repo';
import { DEFAULT_FILTER } from '../domain/types';
import { runSync, applyPull, resetCursors, pendingCount, type Transport } from './engine';
import {
  SYNC_KEYS,
  type PullResult,
  type SyncRequest,
  type SyncResponse,
  type WireCollection,
  type WireDeletion,
  type WireRecord,
} from './protocol';

/**
 * A stand-in for the Apps Script bridge with the same semantics: upsert by id,
 * a deletion replaces the row with a tombstone, and a pull returns everything
 * at or after the cursor. Two Engines talking through one of these is as close
 * to two real phones sharing a Sheet as a unit test can get.
 */
function fakeSheet() {
  const records = new Map<string, WireRecord>();
  const collections = new Map<string, WireCollection>();
  const deletions = new Map<string, WireDeletion>();
  let pushes = 0;

  const transport: Transport = async (req: SyncRequest): Promise<SyncResponse> => {
    if (req.op === 'ping') {
      return {
        ok: true,
        op: 'ping',
        server_time: Date.now(),
        sheet_name: 'Fake',
        counts: { records: records.size, collections: collections.size },
      };
    }

    if (req.op === 'push') {
      pushes += 1;
      for (const c of req.collections) collections.set(c.id, c);
      for (const r of req.records) records.set(r.id, r);
      for (const d of req.deletions) {
        deletions.set(`${d.entity}:${d.entity_id}`, d);
        if (d.entity === 'record') records.delete(d.entity_id);
        else collections.delete(d.entity_id);
      }
      return {
        ok: true,
        op: 'push',
        server_time: Date.now(),
        written: {
          records: req.records.length,
          collections: req.collections.length,
          deletions: req.deletions.length,
        },
      };
    }

    const since = req.since;
    return {
      ok: true,
      op: 'pull',
      server_time: Date.now(),
      records: [...records.values()].filter((r) => r.updated_at >= since),
      collections: [...collections.values()].filter((c) => c.updated_at >= since),
      deletions: [...deletions.values()].filter((d) => d.deleted_at >= since),
    };
  };

  return { transport, records, collections, deletions, pushCount: () => pushes };
}

async function device(): Promise<Engine> {
  const e = await freshEngine();
  setSyncState(e, SYNC_KEYS.endpoint, 'https://script.google.com/macros/s/fake/exec');
  setSyncState(e, SYNC_KEYS.secret, 's3cret');
  setSyncState(e, SYNC_KEYS.enabled, '1');
  return e;
}

/**
 * Pin a row's updated_at so conflict ordering is deterministic.
 * Offsets are relative to now, because "dirty" means updated_at has moved
 * past synced_at — a timestamp from 1970 would read as already-synced.
 */
function stamp(e: Engine, table: 'records' | 'collections', id: string, offsetMs: number): void {
  e.run(`UPDATE ${table} SET updated_at = :at WHERE id = :id`, {
    ':at': Date.now() + offsetMs,
    ':id': id,
  });
}

function stampDeletion(e: Engine, id: string, offsetMs: number): void {
  e.run('UPDATE deleted_rows SET deleted_at = :at WHERE entity_id = :id', {
    ':at': Date.now() + offsetMs,
    ':id': id,
  });
}

const ids = (e: Engine) =>
  listRecords(e, DEFAULT_FILTER, { limit: 500 })
    .map((r) => r.id)
    .sort();

let sheet: ReturnType<typeof fakeSheet>;
let A: Engine;
let B: Engine;

beforeEach(async () => {
  sheet = fakeSheet();
  A = await device();
  B = await device();
});

describe('first sync', () => {
  it('uploads everything, then a second device receives all of it', async () => {
    const cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    createRecord(A, { collectionId: cid, type: 'out', amountMinor: 12_900, description: 'Lunch', occurredAt: 1000 });
    createRecord(A, { collectionId: cid, type: 'in', amountMinor: 50_000, description: 'Refund', occurredAt: 2000 });

    await runSync(A, sheet.transport);
    expect(sheet.records.size).toBe(2);
    expect(sheet.collections.size).toBe(1);

    await runSync(B, sheet.transport);
    expect(ids(B)).toEqual(ids(A));
    const lunch = listRecords(B, DEFAULT_FILTER).find((r) => r.description === 'Lunch')!;
    expect(lunch.amountMinor).toBe(12_900);
    expect(lunch.collectionName).toBe('Food');
    expect(lunch.type).toBe('out');
  });

  it('round-trips money exactly, including awkward fractions', async () => {
    const cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    for (const amount of [1, 7, 99, 12_345, 10, 9_999_999_99]) {
      createRecord(A, { collectionId: cid, type: 'out', amountMinor: amount, description: `a${amount}`, occurredAt: 1000 });
    }
    await runSync(A, sheet.transport);
    await runSync(B, sheet.transport);

    const got = listRecords(B, DEFAULT_FILTER, { limit: 500 })
      .map((r) => r.amountMinor)
      .sort((x, y) => x - y);
    expect(got).toEqual([1, 7, 10, 99, 12_345, 9_999_999_99].sort((x, y) => x - y));
  });
});

describe('deletes propagate', () => {
  let cid: string;
  let rid: string;

  beforeEach(async () => {
    cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    rid = createRecord(A, { collectionId: cid, type: 'out', amountMinor: 100, description: 'x', occurredAt: 1000 });
    await runSync(A, sheet.transport);
    await runSync(B, sheet.transport);
    expect(ids(B)).toContain(rid);
  });

  it('a delete on one device removes it from the other', async () => {
    deleteRecord(A, rid);
    await runSync(A, sheet.transport);
    await runSync(B, sheet.transport);
    expect(getRecord(B, rid)).toBeNull();
  });

  it('a deleted record is never resurrected, however many times it syncs', async () => {
    deleteRecord(A, rid);
    await runSync(A, sheet.transport);
    for (let i = 0; i < 4; i += 1) {
      await runSync(A, sheet.transport);
      await runSync(B, sheet.transport);
    }
    expect(getRecord(A, rid)).toBeNull();
    expect(getRecord(B, rid)).toBeNull();
  });

  it('deleting a collection does not strand its records on the other device', async () => {
    deleteRecord(A, rid);
    deleteCollection(A, cid);
    await runSync(A, sheet.transport);
    await runSync(B, sheet.transport);
    expect(listCollections(B).find((c) => c.id === cid)).toBeUndefined();
    expect(getRecord(B, rid)).toBeNull();
  });
});

describe('conflicts resolve last-write-wins', () => {
  let cid: string;
  let rid: string;

  beforeEach(async () => {
    cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    rid = createRecord(A, { collectionId: cid, type: 'out', amountMinor: 100, description: 'original', occurredAt: 1000 });
    await runSync(A, sheet.transport);
    await runSync(B, sheet.transport);
  });

  it('the newer edit wins on both devices', async () => {
    updateRecord(A, rid, { collectionId: cid, type: 'out', amountMinor: 200, description: 'older edit', occurredAt: 1000 });
    stamp(A, 'records', rid, 5_000);

    updateRecord(B, rid, { collectionId: cid, type: 'out', amountMinor: 300, description: 'newer edit', occurredAt: 1000 });
    stamp(B, 'records', rid, 9_000);

    await runSync(A, sheet.transport);
    await runSync(B, sheet.transport);
    await runSync(A, sheet.transport);

    expect(getRecord(A, rid)!.description).toBe('newer edit');
    expect(getRecord(B, rid)!.description).toBe('newer edit');
    expect(getRecord(A, rid)!.amountMinor).toBe(300);
  });

  it('an older incoming copy never overwrites a newer local one', async () => {
    updateRecord(B, rid, { collectionId: cid, type: 'out', amountMinor: 999, description: 'local newer', occurredAt: 1000 });
    stamp(B, 'records', rid, 50_000);

    // The Sheet still holds the original, older copy.
    await runSync(B, sheet.transport);
    resetCursors(B);
    await runSync(B, sheet.transport);

    expect(getRecord(B, rid)!.description).toBe('local newer');
  });

  it('an edit made after a delete elsewhere keeps the record', async () => {
    deleteRecord(A, rid);
    stampDeletion(A, rid, -60_000);
    await runSync(A, sheet.transport);

    updateRecord(B, rid, { collectionId: cid, type: 'out', amountMinor: 777, description: 'revived', occurredAt: 1000 });
    stamp(B, 'records', rid, 90_000);

    await runSync(B, sheet.transport);
    expect(getRecord(B, rid)!.description).toBe('revived');
  });

  it('a delete made after an edit elsewhere removes the record', async () => {
    updateRecord(B, rid, { collectionId: cid, type: 'out', amountMinor: 777, description: 'edit', occurredAt: 1000 });
    stamp(B, 'records', rid, -60_000);
    await runSync(B, sheet.transport);

    deleteRecord(A, rid);
    stampDeletion(A, rid, 99_000);
    await runSync(A, sheet.transport);

    resetCursors(B);
    await runSync(B, sheet.transport);
    expect(getRecord(B, rid)).toBeNull();
  });
});

describe('robustness', () => {
  it('skips a record whose collection has not arrived, then imports it later', async () => {
    const cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    const rid = createRecord(A, { collectionId: cid, type: 'out', amountMinor: 100, description: 'x', occurredAt: 1000 });
    await runSync(A, sheet.transport);

    // Deliver the record alone — its collection is withheld.
    const orphanOnly: PullResult = {
      ok: true,
      op: 'pull',
      server_time: Date.now(),
      records: [...sheet.records.values()],
      collections: [],
      deletions: [],
    };
    const first = applyPull(B, orphanOnly);
    expect(first.records).toBe(0);
    expect(first.skipped.orphan).toBe(1);
    expect(getRecord(B, rid)).toBeNull();

    // Now the collection shows up and the record lands.
    await runSync(B, sheet.transport);
    expect(getRecord(B, rid)).not.toBeNull();
  });

  it('renames rather than drops a collection whose name is already taken', async () => {
    createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    await runSync(A, sheet.transport);

    // B independently made its own differently-identified "Food".
    createCollection(B, { name: 'Food', icon: 'tag', color: 'cat-1' });
    await runSync(B, sheet.transport);

    const names = listCollections(B).map((c) => c.name).sort();
    expect(names).toHaveLength(2);
    expect(names).toContain('Food');
    expect(names).toContain('Food (2)');
  });

  it('a second sync with nothing new sends nothing and changes nothing', async () => {
    const cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    createRecord(A, { collectionId: cid, type: 'out', amountMinor: 100, description: 'x', occurredAt: 1000 });
    await runSync(A, sheet.transport);
    expect(pendingCount(A)).toBe(0);

    const before = sheet.pushCount();
    const outcome = await runSync(A, sheet.transport);
    expect(sheet.pushCount()).toBe(before); // no push attempted at all
    expect(outcome.pulled.records).toBe(0);
    expect(outcome.pulled.collections).toBe(0);
  });

  it('counts exactly what is still waiting to be sent', async () => {
    expect(pendingCount(A)).toBe(0);
    const cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    expect(pendingCount(A)).toBe(1);
    const rid = createRecord(A, { collectionId: cid, type: 'out', amountMinor: 100, description: 'x', occurredAt: 1000 });
    expect(pendingCount(A)).toBe(2);
    await runSync(A, sheet.transport);
    expect(pendingCount(A)).toBe(0);

    deleteRecord(A, rid);
    expect(pendingCount(A)).toBe(1);
    await runSync(A, sheet.transport);
    expect(pendingCount(A)).toBe(0);
  });

  it('an edit made while the push is in flight is not marked as sent', async () => {
    const cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    const rid = createRecord(A, { collectionId: cid, type: 'out', amountMinor: 100, description: 'before', occurredAt: 1000 });

    // Mutate the row mid-request, exactly as a fast-fingered user would.
    const racing: Transport = async (req) => {
      if (req.op === 'push') {
        updateRecord(A, rid, { collectionId: cid, type: 'out', amountMinor: 555, description: 'after', occurredAt: 1000 });
        stamp(A, 'records', rid, 30_000);
      }
      return sheet.transport(req);
    };

    await runSync(A, racing);
    // The newer edit must still be queued, not silently marked clean.
    expect(pendingCount(A)).toBeGreaterThan(0);

    await runSync(A, sheet.transport);
    expect(sheet.records.get(rid)!.description).toBe('after');
    expect(pendingCount(A)).toBe(0);
  });

  it('does not echo pulled rows straight back on the next push', async () => {
    const cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    createRecord(A, { collectionId: cid, type: 'out', amountMinor: 100, description: 'x', occurredAt: 1000 });
    await runSync(A, sheet.transport);

    await runSync(B, sheet.transport); // B pulls A's rows
    const before = sheet.pushCount();
    await runSync(B, sheet.transport); // should have nothing of its own to send
    expect(sheet.pushCount()).toBe(before);
  });

  it('surfaces a server error instead of silently losing the change', async () => {
    const failing: Transport = async () => ({ ok: false, error: 'Wrong sync secret.', code: 'unauthorized' });
    const cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    createRecord(A, { collectionId: cid, type: 'out', amountMinor: 100, description: 'x', occurredAt: 1000 });
    await expect(runSync(A, failing)).rejects.toThrow('Wrong sync secret');
  });

  it('retries the same change after a failure rather than skipping it', async () => {
    const cid = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    createRecord(A, { collectionId: cid, type: 'out', amountMinor: 100, description: 'x', occurredAt: 1000 });

    const failing: Transport = async () => ({ ok: false, error: 'boom', code: 'server_error' });
    await expect(runSync(A, failing)).rejects.toThrow();

    // The cursor must not have advanced, so the retry carries everything.
    await runSync(A, sheet.transport);
    expect(sheet.records.size).toBe(1);
    expect(sheet.collections.size).toBe(1);
  });
});

describe('recovering a wiped device', () => {
  it('restores the whole ledger from the Sheet onto an empty install', async () => {
    const food = createCollection(A, { name: 'Food', icon: 'utensils', color: 'cat-2' });
    const rent = createCollection(A, { name: 'Rent', icon: 'home', color: 'cat-7' });
    for (let i = 0; i < 25; i += 1) {
      createRecord(A, {
        collectionId: i % 2 ? food : rent,
        type: i % 5 === 0 ? 'in' : 'out',
        amountMinor: (i + 1) * 137,
        description: `item ${i}`,
        occurredAt: 1_000 + i * 86_400_000,
      });
    }
    await runSync(A, sheet.transport);

    // "Cleared browser data": a brand new, empty database.
    const fresh = await device();
    expect(listRecords(fresh, DEFAULT_FILTER)).toHaveLength(0);

    await runSync(fresh, sheet.transport);

    expect(ids(fresh)).toEqual(ids(A));
    expect(listCollections(fresh).map((c) => c.name).sort()).toEqual(['Food', 'Rent']);
    const sum = (e: Engine) =>
      listRecords(e, DEFAULT_FILTER, { limit: 500 }).reduce(
        (t, r) => t + (r.type === 'in' ? r.amountMinor : -r.amountMinor),
        0,
      );
    expect(sum(fresh)).toBe(sum(A));
  });
});
