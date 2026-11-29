/** Local-time helpers for `<input type="date">`, which speaks yyyy-mm-dd. */

export function toDateInput(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fromDateInput(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

export function toTimeInput(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function withTime(dayTs: number, time: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  const d = new Date(dayTs);
  if (!m) return d.getTime();
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d.getTime();
}

const DATE_FULL = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const TIME_FMT = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

export function formatDate(ts: number): string {
  return DATE_FULL.format(ts);
}

export function formatTime(ts: number): string {
  return TIME_FMT.format(ts);
}

/** "Today" / "Yesterday" / "12 Nov 2026" — the label used on ledger rows. */
export function formatRelativeDay(ts: number, now: number = Date.now()): string {
  const startOf = (t: number) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const days = Math.round((startOf(now) - startOf(ts)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days === -1) return 'Tomorrow';
  return DATE_FULL.format(ts);
}
