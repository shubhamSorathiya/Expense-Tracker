import { PERIOD_LABELS, periodLabel } from '../../domain/period';
import { DEFAULT_FILTER, type RecordFilter } from '../../domain/types';
import { IconClose } from '../ui/icons-ui';

/**
 * Writes the active filter out in words.
 *
 * Filters persist across launches, so the app must never silently show a
 * narrowed view that looks like the whole picture — each chip names what is
 * applied and removes it on tap.
 */
export function ActiveFilterChips({
  filter,
  onChange,
  now = Date.now(),
}: {
  filter: RecordFilter;
  onChange: (filter: RecordFilter) => void;
  now?: number;
}) {
  const chips: Array<{ key: string; label: string; clear: () => void }> = [];

  if (filter.period.key !== 'all') {
    chips.push({
      key: 'period',
      label: `${PERIOD_LABELS[filter.period.key]} · ${periodLabel(filter.period, now)}`,
      clear: () => onChange({ ...filter, period: { key: 'all' } }),
    });
  }
  if (filter.type !== 'all') {
    chips.push({
      key: 'type',
      label: filter.type === 'in' ? 'Cash In only' : 'Cash Out only',
      clear: () => onChange({ ...filter, type: 'all' }),
    });
  }
  if (filter.sort !== 'newest') {
    chips.push({
      key: 'sort',
      label: 'Oldest first',
      clear: () => onChange({ ...filter, sort: 'newest' }),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.clear}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface-2 py-1.5 pl-3 pr-2 text-[12.5px] font-semibold text-ink-2 transition hover:text-ink"
        >
          {chip.label}
          <IconClose size={13} />
        </button>
      ))}
      {chips.length > 1 && (
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_FILTER, collectionId: filter.collectionId })}
          className="shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-ink-3 underline underline-offset-2 hover:text-ink"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
