import { ChipGroup } from '../ui/ChipGroup';
import { IconButton } from '../ui/primitives';
import { IconChevronLeft, IconChevronRight } from '../ui/icons-ui';
import { PERIOD_LABELS, canStepPeriod, periodLabel, resolvePeriod } from '../../domain/period';
import type { Period, PeriodKey } from '../../domain/types';
import { formatDate, fromDateInput, toDateInput } from '../../lib/dates';

const OPTIONS: Array<{ value: PeriodKey; label: string }> = (
  ['all', 'daily', 'weekly', 'monthly', 'yearly', 'custom'] as PeriodKey[]
).map((k) => ({ value: k, label: PERIOD_LABELS[k] }));

/**
 * Period chooser shared by the Home filter and the Analysis filter, so both
 * screens mean exactly the same thing by "Monthly".
 */
export function PeriodPicker({
  value,
  onChange,
  now = Date.now(),
}: {
  value: Period;
  onChange: (period: Period) => void;
  now?: number;
}) {
  const steppable = canStepPeriod(value.key);
  const offset = value.offset ?? 0;
  const resolved = resolvePeriod(value, now);

  const pick = (key: PeriodKey) => {
    if (key === 'custom') {
      const d = new Date(now);
      const from = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      onChange({ key: 'custom', from: value.from ?? from, to: value.to ?? now });
    } else {
      onChange({ key, offset: 0 });
    }
  };

  return (
    <div>
      <ChipGroup options={OPTIONS} value={value.key} onChange={pick} label="Time period" />

      {steppable && (
        <div className="mt-3 flex items-center gap-2 rounded-field border border-line bg-surface-2 p-1.5">
          <IconButton
            label="Previous period"
            size={36}
            className="!border-transparent !bg-transparent"
            onClick={() => onChange({ ...value, offset: offset + 1 })}
          >
            <IconChevronLeft size={18} />
          </IconButton>
          <div className="min-w-0 flex-1 text-center">
            <div className="truncate text-[14px] font-semibold">{periodLabel(value, now)}</div>
            {resolved && (
              <div className="truncate text-[11.5px] text-ink-3">
                {formatDate(resolved.from)} → {formatDate(resolved.to - 1)}
              </div>
            )}
          </div>
          <IconButton
            label="Next period"
            size={36}
            className="!border-transparent !bg-transparent"
            disabled={offset === 0}
            onClick={() => onChange({ ...value, offset: Math.max(0, offset - 1) })}
          >
            <IconChevronRight size={18} />
          </IconButton>
        </div>
      )}

      {value.key === 'custom' && (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <DateInput label="From" value={value.from} max={value.to} onChange={(ts) => onChange({ ...value, from: ts })} />
          <DateInput label="To" value={value.to} min={value.from} onChange={(ts) => onChange({ ...value, to: ts })} />
        </div>
      )}
    </div>
  );
}

function DateInput({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value?: number;
  min?: number;
  max?: number;
  onChange: (ts: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-ink-2">{label}</span>
      <input
        type="date"
        value={value ? toDateInput(value) : ''}
        min={min ? toDateInput(min) : undefined}
        max={max ? toDateInput(max) : undefined}
        onChange={(e) => {
          const ts = fromDateInput(e.target.value);
          if (ts !== null) onChange(ts);
        }}
        className="tnum h-12 w-full rounded-field border border-line bg-surface-2 px-3 text-[14px] outline-none focus:border-ink-3"
      />
    </label>
  );
}
