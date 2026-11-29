/**
 * Calendar-period resolution.
 *
 * Every period is a real calendar unit in the device's local time zone, not a
 * rolling window — "Monthly" means *this month*, so the number matches what a
 * person would get adding up their own statement. All ranges are half-open
 * [from, to) so a transaction at exactly midnight lands in exactly one bucket.
 */
import type { Period, PeriodKey } from './types';

export interface DateRange {
  from: number;
  to: number;
}

export const PERIOD_KEYS: PeriodKey[] = ['all', 'daily', 'weekly', 'monthly', 'yearly', 'custom'];

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  all: 'All',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
  custom: 'Custom',
};

/** Weeks start on Monday, matching the Mon–Sun axis of the activity chart. */
const WEEK_STARTS_ON = 1;

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function startOfWeek(ts: number): number {
  const d = new Date(startOfDay(ts));
  const shift = (d.getDay() - WEEK_STARTS_ON + 7) % 7;
  d.setDate(d.getDate() - shift);
  return d.getTime();
}

export function startOfMonth(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  return d.getTime();
}

export function startOfYear(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setMonth(0, 1);
  return d.getTime();
}

export function addDays(ts: number, n: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

export function addMonths(ts: number, n: number): number {
  const d = new Date(ts);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d.getTime();
}

export function addYears(ts: number, n: number): number {
  const d = new Date(ts);
  d.setFullYear(d.getFullYear() + n);
  return d.getTime();
}

/**
 * Turn a filter period into concrete bounds.
 * `null` means "no bounds" — all of history.
 */
export function resolvePeriod(period: Period, now: number = Date.now()): DateRange | null {
  const back = period.offset ?? 0;

  switch (period.key) {
    case 'all':
      return null;

    case 'daily': {
      const from = addDays(startOfDay(now), -back);
      return { from, to: addDays(from, 1) };
    }

    case 'weekly': {
      const from = addDays(startOfWeek(now), -7 * back);
      return { from, to: addDays(from, 7) };
    }

    case 'monthly': {
      const from = addMonths(startOfMonth(now), -back);
      return { from, to: addMonths(from, 1) };
    }

    case 'yearly': {
      const from = addYears(startOfYear(now), -back);
      return { from, to: addYears(from, 1) };
    }

    case 'custom': {
      if (period.from == null || period.to == null) return null;
      const lo = Math.min(period.from, period.to);
      const hi = Math.max(period.from, period.to);
      // `to` is an inclusive calendar day, so extend to the end of that day.
      return { from: startOfDay(lo), to: addDays(startOfDay(hi), 1) };
    }

    default:
      return null;
  }
}

const DAY_FMT = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const DAY_FMT_NO_YEAR = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const MONTH_FMT = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

/** Human label for the heading above a filtered total. */
export function periodLabel(period: Period, now: number = Date.now()): string {
  const back = period.offset ?? 0;
  const range = resolvePeriod(period, now);

  switch (period.key) {
    case 'all':
      return 'All time';

    case 'daily':
      if (back === 0) return 'Today';
      if (back === 1) return 'Yesterday';
      return range ? DAY_FMT.format(range.from) : 'Daily';

    case 'weekly': {
      if (!range) return 'This week';
      if (back === 0) return 'This week';
      if (back === 1) return 'Last week';
      return `${DAY_FMT_NO_YEAR.format(range.from)} – ${DAY_FMT_NO_YEAR.format(range.to - 1)}`;
    }

    case 'monthly':
      if (back === 0) return 'This month';
      if (back === 1) return 'Last month';
      return range ? MONTH_FMT.format(range.from) : 'Monthly';

    case 'yearly':
      if (back === 0) return 'This year';
      if (back === 1) return 'Last year';
      return range ? String(new Date(range.from).getFullYear()) : 'Yearly';

    case 'custom': {
      if (!range) return 'Custom range';
      const sameDay = addDays(range.from, 1) === range.to;
      if (sameDay) return DAY_FMT.format(range.from);
      return `${DAY_FMT_NO_YEAR.format(range.from)} – ${DAY_FMT.format(range.to - 1)}`;
    }

    default:
      return 'All time';
  }
}

/** Whether stepping one period further back is meaningful. */
export function canStepPeriod(key: PeriodKey): boolean {
  return key === 'daily' || key === 'weekly' || key === 'monthly' || key === 'yearly';
}

// ----- chart buckets ---------------------------------------------------------

export type BucketUnit = 'hour4' | 'day' | 'week' | 'month';

export interface Bucket {
  key: string;
  from: number;
  to: number;
  label: string;
  /** Whether the axis should print this bucket's label (density control). */
  showLabel: boolean;
  isCurrent: boolean;
}

const WEEKDAY_FMT = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const MONTH_SHORT_FMT = new Intl.DateTimeFormat(undefined, { month: 'short' });

function hourLabel(ts: number): string {
  const h = new Date(ts).getHours();
  const suffix = h < 12 ? 'a' : 'p';
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}${suffix}`;
}

/** Pick the bucket size that keeps a chart readable for the given span. */
export function chooseBucketUnit(range: DateRange): BucketUnit {
  const days = (range.to - range.from) / 86_400_000;
  if (days <= 2) return 'hour4';
  if (days <= 35) return 'day';
  if (days <= 190) return 'week';
  return 'month';
}

/**
 * Split a range into chart buckets. The unit steps down one level from the
 * period, so "this year" reads as twelve months and "this week" as seven days.
 */
export function buildBuckets(range: DateRange, now: number = Date.now()): Bucket[] {
  const unit = chooseBucketUnit(range);
  const buckets: Bucket[] = [];

  let cursor =
    unit === 'hour4'
      ? (() => {
          const d = new Date(range.from);
          d.setMinutes(0, 0, 0);
          d.setHours(Math.floor(d.getHours() / 4) * 4);
          return d.getTime();
        })()
      : unit === 'day'
        ? startOfDay(range.from)
        : unit === 'week'
          ? startOfWeek(range.from)
          : startOfMonth(range.from);

  let guard = 0;
  while (cursor < range.to && guard++ < 500) {
    let next: number;
    let label: string;

    switch (unit) {
      case 'hour4':
        next = cursor + 4 * 3_600_000;
        label = hourLabel(cursor);
        break;
      case 'day':
        next = addDays(cursor, 1);
        label = '';
        break;
      case 'week':
        next = addDays(cursor, 7);
        label = DAY_FMT_NO_YEAR.format(cursor);
        break;
      default:
        next = addMonths(cursor, 1);
        label = MONTH_SHORT_FMT.format(cursor);
        break;
    }

    buckets.push({
      key: String(cursor),
      from: cursor,
      to: next,
      label,
      showLabel: true,
      isCurrent: now >= cursor && now < next,
    });

    cursor = next;
  }

  if (unit === 'day') {
    // Up to a week reads best as weekday names; longer spans as day numbers,
    // thinned so labels never collide.
    const asWeekday = buckets.length <= 8;
    const step = asWeekday ? 1 : buckets.length <= 16 ? 2 : Math.ceil(buckets.length / 8);
    buckets.forEach((b, i) => {
      b.label = asWeekday ? WEEKDAY_FMT.format(b.from) : String(new Date(b.from).getDate());
      b.showLabel = asWeekday || i % step === 0;
    });
  } else if (buckets.length > 8) {
    const step = Math.ceil(buckets.length / 8);
    buckets.forEach((b, i) => {
      b.showLabel = i % step === 0;
    });
  }

  return buckets;
}

/** Caption under the activity chart title, e.g. "By day · Mon – Sun". */
export function bucketCaption(unit: BucketUnit): string {
  switch (unit) {
    case 'hour4':
      return 'By 4-hour block';
    case 'day':
      return 'By day';
    case 'week':
      return 'By week';
    default:
      return 'By month';
  }
}
