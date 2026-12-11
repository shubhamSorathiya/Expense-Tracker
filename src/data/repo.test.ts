import { beforeEach, describe, expect, it } from 'vitest';
import type { Engine } from '../db/engine';
import { freshEngine } from '../test/helpers';
import { memoryAdapter } from '../db/persistence';
import { PREBUILT_COLLECTIONS } from '../domain/seed';
import { buildBuckets, resolvePeriod } from '../domain/period';
import { CAT_COLORS, DEFAULT_FILTER, type RecordFilter } from '../domain/types';
import {
  CollectionInUseError,
  DuplicateCollectionError,
  bucketSeries,
  categoryBreakdown,
  countRecords,
  createCollection,
  createRecord,
  deleteCollection,
  deleteRecord,
  getRecord,
  listCollections,
  listCollectionsWithStats,
  listRecords,
  restoreRecord,
  setSetting,
  getSetting,
  suggestColor,
  totals,
  updateRecord,
} from './repo';

// Wed 2026-11-25 14:30 local.
const NOW = new Date(2026, 10, 25, 14, 30).getTime();
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).getTime();

let engine: Engine;
let food: string;
let salary: string;
let transport: string;

function seed(): void {
  engine.tx(() => {
    for (const c of PREBUILT_COLLECTIONS) createCollection(engine, c);
  });
  const all = listCollections(engine);
  food = all.find((c) => c.name === 'Food & Dining')!.id;
  salary = all.find((c) => c.name === 'Salary & Income')!.id;
  transport = all.find((c) => c.name === 'Transport & Logistics')!.id;
}

beforeEach(async () => {
  engine = await freshEngine();
  seed();
});

const F = (over: Partial<RecordFilter> = {}): RecordFilter => ({ ...DEFAULT_FILTER, ...over });

describe('schema', () => {
  it('creates the prebuilt collections', () => {
    expect(listCollections(engine)).toHaveLength(PREBUILT_COLLECTIONS.length);
  });

  it('refuses a duplicate name regardless of case', () => {
    expect(() => createCollection(engine, { name: 'food & dining', icon: 'tag', color: 'cat-1' }))
      .toThrow(DuplicateCollectionError);
  });

  it('refuses a negative or zero amount at the database level', () => {
    expect(() =>
      createRecord(engine, { collectionId: food, type: 'out', amountMinor: 0, description: 'x', occurredAt: NOW }),
    ).toThrow();
    expect(() =>
      createRecord(engine, { collectionId: food, type: 'out', amountMinor: -5, description: 'x', occurredAt: NOW }),
    ).toThrow();
  });

  it('refuses an unknown record type', () => {
    expect(() =>
      engine.run(
        `INSERT INTO records VALUES ('x', :c, 'sideways', 100, 'd', :t, :t, :t)`,
        { ':c': food, ':t': NOW },
      ),
    ).toThrow();
  });

  it('refuses a record pointing at a collection that does not exist', () => {
    expect(() =>
      createRecord(engine, { collectionId: 'nope', type: 'out', amountMinor: 100, description: 'x', occurredAt: NOW }),
    ).toThrow();
  });

  it('refuses to delete a collection that still holds records', () => {
    createRecord(engine, { collectionId: food, type: 'out', amountMinor: 100, description: 'x', occurredAt: NOW });
    expect(() => deleteCollection(engine, food)).toThrow(CollectionInUseError);
  });

  it('hands out an unused palette slot while any remain', async () => {
    const empty = await freshEngine();
    createCollection(empty, { name: 'Food & Dining', icon: 'utensils', color: 'cat-2' });
    const colour = suggestColor(empty);
    expect(colour).not.toBe('cat-2');
    expect(listCollections(empty).map((c) => c.color)).not.toContain(colour);
  });

  it('spreads collisions evenly once every slot is taken', () => {
    // The seven prebuilts already occupy all seven assignable slots.
    expect(suggestColor(engine)).toBe('cat-1');
    createCollection(engine, { name: 'Extra', icon: 'tag', color: 'cat-1' });
    expect(suggestColor(engine)).toBe('cat-2');
  });

  it('never suggests the red slot, which reads as cash-out status', () => {
    expect(CAT_COLORS).not.toContain('cat-8');
  });
});

describe('records CRUD', () => {
  it('round-trips a record with its collection joined in', () => {
    const id = createRecord(engine, {
      collectionId: food, type: 'out', amountMinor: 3000, description: 'lunch', occurredAt: NOW,
    });
    const got = getRecord(engine, id)!;
    expect(got.description).toBe('lunch');
    expect(got.amountMinor).toBe(3000);
    expect(got.collectionName).toBe('Food & Dining');
  });

  it('trims whitespace from the description', () => {
    const id = createRecord(engine, {
      collectionId: food, type: 'out', amountMinor: 100, description: '   lunch  ', occurredAt: NOW,
    });
    expect(getRecord(engine, id)!.description).toBe('lunch');
  });

  it('updates in place and bumps updated_at only', () => {
    const id = createRecord(engine, {
      collectionId: food, type: 'out', amountMinor: 3000, description: 'lunch', occurredAt: NOW,
    });
    const before = getRecord(engine, id)!;
    updateRecord(engine, id, {
      collectionId: transport, type: 'in', amountMinor: 5800, description: 'refund', occurredAt: NOW,
    });
    const after = getRecord(engine, id)!;
    expect(after.createdAt).toBe(before.createdAt);
    expect(after.updatedAt).toBeGreaterThanOrEqual(before.updatedAt);
    expect(after.type).toBe('in');
    expect(after.collectionName).toBe('Transport & Logistics');
  });

  it('deletes and restores a record byte for byte', () => {
    const id = createRecord(engine, {
      collectionId: food, type: 'out', amountMinor: 3000, description: 'lunch', occurredAt: NOW,
    });
    const removed = deleteRecord(engine, id)!;
    expect(getRecord(engine, id)).toBeNull();
    restoreRecord(engine, removed);
    expect(getRecord(engine, id)).toEqual(removed);
  });

  it('returns null when deleting something that is not there', () => {
    expect(deleteRecord(engine, 'missing')).toBeNull();
  });
});

describe('filter drives the list AND the totals from one predicate', () => {
  beforeEach(() => {
    engine.tx(() => {
      // Today
      createRecord(engine, { collectionId: food, type: 'out', amountMinor: 3000, description: 'lunch', occurredAt: at(2026, 10, 25, 13) });
      createRecord(engine, { collectionId: transport, type: 'out', amountMinor: 4000, description: 'uber', occurredAt: at(2026, 10, 25, 9) });
      // Earlier this week (Mon 23rd)
      createRecord(engine, { collectionId: food, type: 'out', amountMinor: 5000, description: 'breakfast', occurredAt: at(2026, 10, 23, 8) });
      // Earlier this month
      createRecord(engine, { collectionId: salary, type: 'in', amountMinor: 1_000_000, description: 'salary', occurredAt: at(2026, 10, 1, 10) });
      // Last month
      createRecord(engine, { collectionId: food, type: 'out', amountMinor: 1200, description: 'snacks', occurredAt: at(2026, 9, 14, 19) });
      // Last year
      createRecord(engine, { collectionId: salary, type: 'in', amountMinor: 500_000, description: 'bonus', occurredAt: at(2025, 5, 2, 11) });
    });
  });

  it('all-time sees everything', () => {
    const f = F();
    expect(countRecords(engine, f, NOW)).toBe(6);
    const t = totals(engine, f, NOW);
    expect(t.cashIn).toBe(1_500_000);
    expect(t.cashOut).toBe(13_200);
    expect(t.net).toBe(1_486_800);
  });

  it('daily narrows both halves to today', () => {
    const f = F({ period: { key: 'daily' } });
    const rows = listRecords(engine, f, { now: NOW });
    const t = totals(engine, f, NOW);
    expect(rows).toHaveLength(2);
    expect(t.count).toBe(2);
    expect(t.cashOut).toBe(7000);
    expect(t.cashIn).toBe(0);
    expect(t.net).toBe(-7000);
  });

  it('weekly, monthly and yearly each widen the same two halves together', () => {
    const cases: Array<[RecordFilter, number, number, number]> = [
      [F({ period: { key: 'weekly' } }), 3, 0, 12_000],
      [F({ period: { key: 'monthly' } }), 4, 1_000_000, 12_000],
      [F({ period: { key: 'yearly' } }), 5, 1_000_000, 13_200],
    ];
    for (const [f, count, cashIn, cashOut] of cases) {
      const rows = listRecords(engine, f, { now: NOW });
      const t = totals(engine, f, NOW);
      expect(rows.length).toBe(count);
      expect(t.count).toBe(count);
      expect(t.cashIn).toBe(cashIn);
      expect(t.cashOut).toBe(cashOut);
      expect(t.net).toBe(cashIn - cashOut);
    }
  });

  it('a custom range is honoured by both halves', () => {
    const f = F({ period: { key: 'custom', from: at(2026, 9, 1), to: at(2026, 10, 1) } });
    expect(listRecords(engine, f, { now: NOW })).toHaveLength(2);
    expect(totals(engine, f, NOW).count).toBe(2);
  });

  it('stepping one period back shows the previous month only', () => {
    const f = F({ period: { key: 'monthly', offset: 1 } });
    const rows = listRecords(engine, f, { now: NOW });
    expect(rows).toHaveLength(1);
    expect(rows[0].description).toBe('snacks');
  });

  it('the list and the totals never disagree, across every filter combination', () => {
    const periods = ['all', 'daily', 'weekly', 'monthly', 'yearly'] as const;
    for (const key of periods) {
      for (const type of ['all', 'in', 'out'] as const) {
        const f = F({ period: { key }, type });
        const rows = listRecords(engine, f, { limit: 1000, now: NOW });
        const t = totals(engine, f, NOW);

        // The visible rows must always be a subset of what the tiles counted.
        expect(rows.length).toBeLessThanOrEqual(t.count);

        const seen = rows.reduce(
          (acc, r) => {
            if (r.type === 'in') acc.in += r.amountMinor;
            else acc.out += r.amountMinor;
            return acc;
          },
          { in: 0, out: 0 },
        );
        if (type === 'all') {
          expect(seen.in).toBe(t.cashIn);
          expect(seen.out).toBe(t.cashOut);
        } else if (type === 'in') {
          expect(seen.in).toBe(t.cashIn);
        } else {
          expect(seen.out).toBe(t.cashOut);
        }
      }
    }
  });

  it('a type filter narrows the rows but keeps both tiles reporting the period', () => {
    const f = F({ period: { key: 'monthly' }, type: 'out' });
    const rows = listRecords(engine, f, { now: NOW });
    const t = totals(engine, f, NOW);
    expect(rows.every((r) => r.type === 'out')).toBe(true);
    // Cash In must not silently read zero just because the list hides it.
    expect(t.cashIn).toBe(1_000_000);
    expect(t.cashOut).toBe(12_000);
  });

  it('sorts newest or oldest first', () => {
    const newest = listRecords(engine, F({ sort: 'newest' }), { now: NOW });
    const oldest = listRecords(engine, F({ sort: 'oldest' }), { now: NOW });
    expect(newest[0].description).toBe('lunch');
    expect(oldest[0].description).toBe('bonus');
    expect(newest.map((r) => r.id).reverse()).toEqual(oldest.map((r) => r.id));
  });

  it('paginates without dropping or repeating a row', () => {
    const page1 = listRecords(engine, F(), { limit: 4, offset: 0, now: NOW });
    const page2 = listRecords(engine, F(), { limit: 4, offset: 4, now: NOW });
    const ids = new Set([...page1, ...page2].map((r) => r.id));
    expect(page1).toHaveLength(4);
    expect(page2).toHaveLength(2);
    expect(ids.size).toBe(6);
  });

  it('scopes to one collection when asked', () => {
    const f = F({ collectionId: food });
    expect(countRecords(engine, f, NOW)).toBe(3);
    expect(totals(engine, f, NOW).cashOut).toBe(9200);
  });
});

describe('analysis', () => {
  beforeEach(() => {
    engine.tx(() => {
      createRecord(engine, { collectionId: food, type: 'out', amountMinor: 6000, description: 'a', occurredAt: at(2026, 10, 23) });
      createRecord(engine, { collectionId: food, type: 'out', amountMinor: 2000, description: 'b', occurredAt: at(2026, 10, 25) });
      createRecord(engine, { collectionId: transport, type: 'out', amountMinor: 2000, description: 'c', occurredAt: at(2026, 10, 25) });
      createRecord(engine, { collectionId: salary, type: 'in', amountMinor: 50_000, description: 'd', occurredAt: at(2026, 10, 24) });
    });
  });

  it('breaks spend down by collection, largest first, with shares summing to 1', () => {
    const slices = categoryBreakdown(engine, F({ period: { key: 'monthly' } }), 'out', NOW);
    expect(slices.map((s) => s.name)).toEqual(['Food & Dining', 'Transport & Logistics']);
    expect(slices[0].amount).toBe(8000);
    expect(slices[0].share).toBeCloseTo(0.8, 6);
    expect(slices.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 6);
  });

  it('breaks income down separately from spend', () => {
    const slices = categoryBreakdown(engine, F({ period: { key: 'monthly' } }), 'in', NOW);
    expect(slices).toHaveLength(1);
    expect(slices[0].name).toBe('Salary & Income');
  });

  it('returns an empty breakdown rather than NaN shares when nothing matches', () => {
    const slices = categoryBreakdown(engine, F({ period: { key: 'daily', offset: 99 } }), 'out', NOW);
    expect(slices).toEqual([]);
  });

  it('buckets the week so every rupee lands in exactly one bar', () => {
    const f = F({ period: { key: 'weekly' } });
    const range = resolvePeriod(f.period, NOW)!;
    const points = bucketSeries(engine, f, buildBuckets(range, NOW), NOW);
    expect(points).toHaveLength(7);

    const t = totals(engine, f, NOW);
    expect(points.reduce((s, p) => s + p.cashIn, 0)).toBe(t.cashIn);
    expect(points.reduce((s, p) => s + p.cashOut, 0)).toBe(t.cashOut);

    expect(points[0].cashOut).toBe(6000); // Mon 23rd
    expect(points[1].cashIn).toBe(50_000); // Tue 24th
    expect(points[2].cashOut).toBe(4000); // Wed 25th
  });

  it('buckets a month and a year without losing a rupee either', () => {
    for (const key of ['monthly', 'yearly'] as const) {
      const f = F({ period: { key } });
      const range = resolvePeriod(f.period, NOW)!;
      const points = bucketSeries(engine, f, buildBuckets(range, NOW), NOW);
      const t = totals(engine, f, NOW);
      expect(points.reduce((s, p) => s + p.cashIn, 0)).toBe(t.cashIn);
      expect(points.reduce((s, p) => s + p.cashOut, 0)).toBe(t.cashOut);
    }
  });

  it('counts a midnight transaction once, in the later bucket', () => {
    const midnight = new Date(2026, 10, 24, 0, 0, 0, 0).getTime();
    createRecord(engine, { collectionId: food, type: 'out', amountMinor: 111, description: 'edge', occurredAt: midnight });
    const f = F({ period: { key: 'weekly' } });
    const points = bucketSeries(engine, f, buildBuckets(resolvePeriod(f.period, NOW)!, NOW), NOW);
    const hits = points.filter((p) => p.cashOut % 1000 === 111);
    expect(hits).toHaveLength(1);
    expect(points[1].cashOut).toBe(111); // Tuesday, not Monday
  });
});

describe('collection stats honour the active period', () => {
  beforeEach(() => {
    engine.tx(() => {
      createRecord(engine, { collectionId: food, type: 'out', amountMinor: 5000, description: 'this month', occurredAt: at(2026, 10, 20) });
      createRecord(engine, { collectionId: food, type: 'out', amountMinor: 9000, description: 'last month', occurredAt: at(2026, 9, 20) });
      createRecord(engine, { collectionId: salary, type: 'in', amountMinor: 20_000, description: 'pay', occurredAt: at(2026, 10, 2) });
    });
  });

  it('counts all history under the all-time filter', () => {
    const stats = listCollectionsWithStats(engine, F(), undefined, NOW);
    const f = stats.find((c) => c.name === 'Food & Dining')!;
    expect(f.recordCount).toBe(2);
    expect(f.net).toBe(-14_000);
  });

  it('narrows to the period when one is set', () => {
    const stats = listCollectionsWithStats(engine, F({ period: { key: 'monthly' } }), undefined, NOW);
    const f = stats.find((c) => c.name === 'Food & Dining')!;
    expect(f.recordCount).toBe(1);
    expect(f.net).toBe(-5000);
  });

  it('keeps empty collections visible with zeroed stats', () => {
    const stats = listCollectionsWithStats(engine, F(), undefined, NOW);
    expect(stats).toHaveLength(PREBUILT_COLLECTIONS.length);
    const rent = stats.find((c) => c.name === 'Rent')!;
    expect(rent.recordCount).toBe(0);
    expect(rent.net).toBe(0);
  });

  it('filters by kind', () => {
    createCollection(engine, { name: 'Side hustle', icon: 'tag', color: 'cat-1', kind: 'owned' });
    expect(listCollectionsWithStats(engine, F(), 'owned', NOW)).toHaveLength(1);
    expect(listCollectionsWithStats(engine, F(), 'prebuilt', NOW)).toHaveLength(PREBUILT_COLLECTIONS.length);
  });
});

describe('transactions and durability', () => {
  it('rolls the whole batch back when one statement fails', () => {
    const before = countRecords(engine, F(), NOW);
    expect(() =>
      engine.tx(() => {
        createRecord(engine, { collectionId: food, type: 'out', amountMinor: 100, description: 'ok', occurredAt: NOW });
        createRecord(engine, { collectionId: 'nope', type: 'out', amountMinor: 100, description: 'bad', occurredAt: NOW });
      }),
    ).toThrow();
    expect(countRecords(engine, F(), NOW)).toBe(before);
  });

  it('survives a close and reopen with the same bytes', async () => {
    const adapter = memoryAdapter();
    const first = await freshEngine(adapter);
    first.tx(() => {
      const id = createCollection(first, { name: 'Persisted', icon: 'tag', color: 'cat-1' });
      createRecord(first, { collectionId: id, type: 'in', amountMinor: 12_345, description: 'kept', occurredAt: NOW });
    });
    await first.flush();
    first.close();

    const second = await freshEngine(adapter);
    const rows = listRecords(second, F(), { now: NOW });
    expect(rows).toHaveLength(1);
    expect(rows[0].description).toBe('kept');
    expect(rows[0].amountMinor).toBe(12_345);
    expect(listCollections(second).map((c) => c.name)).toContain('Persisted');
  });

  it('does not re-run migrations on reopen', async () => {
    const adapter = memoryAdapter();
    const first = await freshEngine(adapter);
    await first.flush();
    first.close();
    const second = await freshEngine(adapter);
    // Re-running the v1 migration would throw "table already exists".
    expect(listCollections(second)).toEqual([]);
  });

  it('stores and reads settings', () => {
    setSetting(engine, 'profile.name', 'Shubham');
    expect(getSetting(engine, 'profile.name')).toBe('Shubham');
    setSetting(engine, 'profile.name', 'Riya');
    expect(getSetting(engine, 'profile.name')).toBe('Riya');
    expect(getSetting(engine, 'missing')).toBeNull();
  });
});

describe('write durability', () => {
  it('persists a single write with no debounce window to lose it in', async () => {
    const adapter = memoryAdapter();
    const first = await freshEngine(adapter);
    const cid = createCollection(first, { name: 'Immediate', icon: 'tag', color: 'cat-1' });
    createRecord(first, { collectionId: cid, type: 'in', amountMinor: 999, description: 'now', occurredAt: NOW });

    // No flush() call and no waiting: simulate the app being torn down the
    // instant after the write returns.
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));

    const reopened = await freshEngine(adapter);
    const rows = listRecords(reopened, F(), { now: NOW });
    expect(rows).toHaveLength(1);
    expect(rows[0].description).toBe('now');
  });

  it('batches a transaction into a single notification', async () => {
    const e = await freshEngine();
    let notifications = 0;
    e.subscribe(() => {
      notifications += 1;
    });
    e.tx(() => {
      for (let i = 0; i < 50; i += 1) {
        createCollection(e, { name: `C${i}`, icon: 'tag', color: 'cat-1' });
      }
    });
    expect(notifications).toBe(1);
    expect(listCollections(e)).toHaveLength(50);
  });

  it('still rolls back and stays quiet when a transaction fails', async () => {
    const e = await freshEngine();
    let notifications = 0;
    e.subscribe(() => {
      notifications += 1;
    });
    expect(() =>
      e.tx(() => {
        createCollection(e, { name: 'Good', icon: 'tag', color: 'cat-1' });
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(notifications).toBe(0);
    expect(listCollections(e)).toHaveLength(0);
  });
});

describe('nested transactions', () => {
  it('lets a transaction contain another one', async () => {
    const e = await freshEngine();
    const id = e.tx(() => {
      const cid = createCollection(e, { name: 'Outer', icon: 'tag', color: 'cat-1' });
      // createRecord/deleteRecord open transactions of their own.
      const rid = createRecord(e, {
        collectionId: cid,
        type: 'out',
        amountMinor: 100,
        description: 'inner',
        occurredAt: NOW,
      });
      deleteRecord(e, rid);
      return cid;
    });
    expect(listCollections(e).map((c) => c.id)).toContain(id);
    expect(countRecords(e, F(), NOW)).toBe(0);
  });

  it('rolls the whole nest back when an inner step fails', async () => {
    const e = await freshEngine();
    expect(() =>
      e.tx(() => {
        createCollection(e, { name: 'Kept?', icon: 'tag', color: 'cat-1' });
        e.tx(() => {
          createCollection(e, { name: 'Also kept?', icon: 'tag', color: 'cat-1' });
          throw new Error('inner boom');
        });
      }),
    ).toThrow('inner boom');
    expect(listCollections(e)).toHaveLength(0);
  });

  it('notifies once for the outermost transaction only', async () => {
    const e = await freshEngine();
    let notifications = 0;
    e.subscribe(() => {
      notifications += 1;
    });
    e.tx(() => {
      e.tx(() => {
        createCollection(e, { name: 'A', icon: 'tag', color: 'cat-1' });
      });
      e.tx(() => {
        createCollection(e, { name: 'B', icon: 'tag', color: 'cat-1' });
      });
    });
    expect(notifications).toBe(1);
  });
});

describe('migration to stable built-in ids', () => {
  it('remaps an old install without detaching its records', async () => {
    const adapter = memoryAdapter();
    const first = await freshEngine(adapter);
    first.tx(() => {
      for (const c of PREBUILT_COLLECTIONS) createCollection(first, c);
    });

    const food = listCollections(first).find((c) => c.name === 'Food & Dining')!;
    expect(food.id).toBe('col_builtin_food');

    for (let i = 0; i < 5; i += 1) {
      createRecord(first, {
        collectionId: food.id,
        type: 'out',
        amountMinor: 100 * (i + 1),
        description: `old ${i}`,
        occurredAt: NOW,
      });
    }

    // Rewind to how a pre-v3 device looked: a random id for the built-in.
    first.tx(() => {
      first.run('PRAGMA defer_foreign_keys = ON');
      first.run("UPDATE records SET collection_id = 'col_legacy_random' WHERE collection_id = 'col_builtin_food'");
      first.run("UPDATE collections SET id = 'col_legacy_random' WHERE id = 'col_builtin_food'");
    });
    first.run('PRAGMA user_version = 2');
    await first.flush();
    first.close();

    // Re-opening runs migration 3.
    const second = await freshEngine(adapter);

    const after = listCollections(second).find((c) => c.name === 'Food & Dining')!;
    expect(after.id).toBe('col_builtin_food');
    expect(listCollections(second).filter((c) => c.name === 'Food & Dining')).toHaveLength(1);

    const rows = listRecords(second, F({ collectionId: 'col_builtin_food' }), { now: NOW });
    expect(rows).toHaveLength(5);
    expect(rows.every((r) => r.collectionName === 'Food & Dining')).toBe(true);
    expect(countRecords(second, F(), NOW)).toBe(5);
  });

  it('leaves a user-made collection with the same name alone', async () => {
    const adapter = memoryAdapter();
    const first = await freshEngine(adapter);
    const mine = createCollection(first, { name: 'Side hustle', icon: 'tag', color: 'cat-1', kind: 'owned' });
    first.run('PRAGMA user_version = 2');
    await first.flush();
    first.close();

    const second = await freshEngine(adapter);
    expect(listCollections(second).find((c) => c.id === mine)?.name).toBe('Side hustle');
  });
});
