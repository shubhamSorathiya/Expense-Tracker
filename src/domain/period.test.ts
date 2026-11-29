import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  buildBuckets,
  canStepPeriod,
  chooseBucketUnit,
  periodLabel,
  resolvePeriod,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from './period';

// Wed 2026-11-25, 14:30 local.
const NOW = new Date(2026, 10, 25, 14, 30, 0, 0).getTime();

const d = (y: number, m: number, day: number, h = 0) => new Date(y, m, day, h, 0, 0, 0).getTime();

describe('resolvePeriod', () => {
  it('treats "all" as unbounded', () => {
    expect(resolvePeriod({ key: 'all' }, NOW)).toBeNull();
  });

  it('daily is the current calendar day, midnight to midnight', () => {
    const r = resolvePeriod({ key: 'daily' }, NOW)!;
    expect(r.from).toBe(d(2026, 10, 25));
    expect(r.to).toBe(d(2026, 10, 26));
  });

  it('weekly starts on Monday and spans seven days', () => {
    const r = resolvePeriod({ key: 'weekly' }, NOW)!;
    expect(new Date(r.from).getDay()).toBe(1);
    expect(r.from).toBe(d(2026, 10, 23));
    expect(r.to).toBe(d(2026, 10, 30));
  });

  it('weekly from a Sunday still resolves to the Monday that began it', () => {
    const sunday = d(2026, 10, 29, 9);
    expect(new Date(sunday).getDay()).toBe(0);
    expect(startOfWeek(sunday)).toBe(d(2026, 10, 23));
  });

  it('monthly is the whole calendar month', () => {
    const r = resolvePeriod({ key: 'monthly' }, NOW)!;
    expect(r.from).toBe(d(2026, 10, 1));
    expect(r.to).toBe(d(2026, 11, 1));
  });

  it('yearly is the whole calendar year', () => {
    const r = resolvePeriod({ key: 'yearly' }, NOW)!;
    expect(r.from).toBe(d(2026, 0, 1));
    expect(r.to).toBe(d(2027, 0, 1));
  });

  it('steps back whole periods with offset', () => {
    expect(resolvePeriod({ key: 'daily', offset: 1 }, NOW)!.from).toBe(d(2026, 10, 24));
    expect(resolvePeriod({ key: 'weekly', offset: 1 }, NOW)!.from).toBe(d(2026, 10, 16));
    expect(resolvePeriod({ key: 'monthly', offset: 1 }, NOW)!.from).toBe(d(2026, 9, 1));
    expect(resolvePeriod({ key: 'yearly', offset: 2 }, NOW)!.from).toBe(d(2024, 0, 1));
  });

  it('custom covers whole days inclusive of both ends', () => {
    const r = resolvePeriod({ key: 'custom', from: d(2026, 10, 10, 18), to: d(2026, 10, 12, 3) }, NOW)!;
    expect(r.from).toBe(d(2026, 10, 10));
    expect(r.to).toBe(d(2026, 10, 13));
  });

  it('custom tolerates reversed bounds', () => {
    const r = resolvePeriod({ key: 'custom', from: d(2026, 10, 12), to: d(2026, 10, 10) }, NOW)!;
    expect(r.from).toBe(d(2026, 10, 10));
    expect(r.to).toBe(d(2026, 10, 13));
  });

  it('custom without both ends falls back to unbounded', () => {
    expect(resolvePeriod({ key: 'custom', from: NOW }, NOW)).toBeNull();
  });

  it('ranges are half-open so a midnight transaction lands in one bucket only', () => {
    const day1 = resolvePeriod({ key: 'daily', offset: 1 }, NOW)!;
    const day0 = resolvePeriod({ key: 'daily' }, NOW)!;
    expect(day1.to).toBe(day0.from);
  });
});

describe('month arithmetic', () => {
  it('clamps to the last day when the target month is shorter', () => {
    const jan31 = d(2026, 0, 31);
    expect(addMonths(jan31, 1)).toBe(d(2026, 1, 28));
  });

  it('startOfMonth / startOfYear zero the time of day', () => {
    const mid = d(2026, 10, 25, 14);
    expect(startOfMonth(mid)).toBe(d(2026, 10, 1));
    expect(startOfYear(mid)).toBe(d(2026, 0, 1));
  });
});

describe('bucketing', () => {
  it('splits a week into seven weekday buckets', () => {
    const r = resolvePeriod({ key: 'weekly' }, NOW)!;
    const buckets = buildBuckets(r, NOW);
    expect(buckets).toHaveLength(7);
    expect(buckets.every((b) => b.showLabel)).toBe(true);
    expect(buckets.filter((b) => b.isCurrent)).toHaveLength(1);
  });

  it('splits a year into twelve month buckets', () => {
    const r = resolvePeriod({ key: 'yearly' }, NOW)!;
    const buckets = buildBuckets(r, NOW);
    expect(buckets).toHaveLength(12);
  });

  it('splits a month into one bucket per day and thins the labels', () => {
    const r = resolvePeriod({ key: 'monthly' }, NOW)!;
    const buckets = buildBuckets(r, NOW);
    expect(buckets).toHaveLength(30); // November
    expect(buckets.filter((b) => b.showLabel).length).toBeLessThanOrEqual(10);
  });

  it('splits a single day into six four-hour blocks', () => {
    const r = resolvePeriod({ key: 'daily' }, NOW)!;
    const buckets = buildBuckets(r, NOW);
    expect(buckets).toHaveLength(6);
    expect(buckets[0].label).toBe('12a');
    expect(buckets[3].label).toBe('12p');
  });

  it('buckets tile the range with no gaps and no overlaps', () => {
    for (const key of ['daily', 'weekly', 'monthly', 'yearly'] as const) {
      const r = resolvePeriod({ key }, NOW)!;
      const buckets = buildBuckets(r, NOW);
      expect(buckets[0].from).toBe(r.from);
      expect(buckets[buckets.length - 1].to).toBe(r.to);
      for (let i = 1; i < buckets.length; i += 1) {
        expect(buckets[i].from).toBe(buckets[i - 1].to);
      }
    }
  });

  it('picks a unit that keeps the bar count readable', () => {
    expect(chooseBucketUnit({ from: NOW, to: addDays(NOW, 1) })).toBe('hour4');
    expect(chooseBucketUnit({ from: NOW, to: addDays(NOW, 7) })).toBe('day');
    expect(chooseBucketUnit({ from: NOW, to: addDays(NOW, 90) })).toBe('week');
    expect(chooseBucketUnit({ from: NOW, to: addDays(NOW, 365) })).toBe('month');
  });

  it('never produces an unbounded number of bars', () => {
    const buckets = buildBuckets({ from: d(2000, 0, 1), to: d(2026, 0, 1) }, NOW);
    expect(buckets.length).toBeLessThanOrEqual(500);
  });
});

describe('periodLabel', () => {
  it('names the common periods in plain language', () => {
    expect(periodLabel({ key: 'all' }, NOW)).toBe('All time');
    expect(periodLabel({ key: 'daily' }, NOW)).toBe('Today');
    expect(periodLabel({ key: 'daily', offset: 1 }, NOW)).toBe('Yesterday');
    expect(periodLabel({ key: 'weekly' }, NOW)).toBe('This week');
    expect(periodLabel({ key: 'monthly' }, NOW)).toBe('This month');
    expect(periodLabel({ key: 'monthly', offset: 1 }, NOW)).toBe('Last month');
    expect(periodLabel({ key: 'yearly' }, NOW)).toBe('This year');
    expect(periodLabel({ key: 'yearly', offset: 1 }, NOW)).toBe('Last year');
  });

  it('names an older period by its date rather than a vague phrase', () => {
    expect(periodLabel({ key: 'monthly', offset: 3 }, NOW)).toMatch(/August 2026/);
  });

  it('collapses a one-day custom range to a single date', () => {
    const label = periodLabel({ key: 'custom', from: d(2026, 10, 10), to: d(2026, 10, 10) }, NOW);
    expect(label).not.toMatch(/–/);
  });
});

describe('canStepPeriod', () => {
  it('allows stepping only through repeating calendar units', () => {
    expect(canStepPeriod('monthly')).toBe(true);
    expect(canStepPeriod('all')).toBe(false);
    expect(canStepPeriod('custom')).toBe(false);
  });
});
