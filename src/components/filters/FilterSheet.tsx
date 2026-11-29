import { useEffect, useState } from 'react';
import { Sheet } from '../ui/Sheet';
import { Button, SegmentedControl } from '../ui/primitives';
import { PeriodPicker } from './PeriodPicker';
import { DEFAULT_FILTER, countActiveFilters, type RecordFilter } from '../../domain/types';

/**
 * The filter sheet.
 *
 * Changes are staged locally and committed on Apply, so dragging through a
 * custom date range does not thrash the whole screen behind the sheet on every
 * keystroke. Clear All resets to the documented defaults rather than to
 * whatever happened to be set when the sheet opened.
 */
export function FilterSheet({
  open,
  onClose,
  value,
  onApply,
  showSort = true,
  showType = true,
  now = Date.now(),
}: {
  open: boolean;
  onClose: () => void;
  value: RecordFilter;
  onApply: (filter: RecordFilter) => void;
  showSort?: boolean;
  showType?: boolean;
  now?: number;
}) {
  const [draft, setDraft] = useState<RecordFilter>(value);

  useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  const active = countActiveFilters(draft);

  const commit = (next: RecordFilter) => {
    onApply(next);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filter transactions"
      subtitle="Applies to the list and the totals together."
      footer={
        <div className="flex gap-3">
          <Button
            variant="secondary"
            block
            disabled={active === 0}
            onClick={() => setDraft({ ...DEFAULT_FILTER, collectionId: draft.collectionId })}
          >
            Clear all
          </Button>
          <Button block onClick={() => commit(draft)}>
            {active === 0 ? 'Apply' : `Apply ${active} filter${active === 1 ? '' : 's'}`}
          </Button>
        </div>
      }
    >
      <div className="space-y-6 pb-4">
        <Group label="Time period">
          <PeriodPicker value={draft.period} onChange={(period) => setDraft({ ...draft, period })} now={now} />
        </Group>

        {showType && (
          <Group label="Record type" hint="Narrows the list. Both totals still report the whole period.">
            <SegmentedControl
              label="Record type"
              value={draft.type}
              onChange={(type) => setDraft({ ...draft, type })}
              options={[
                { value: 'all', label: 'All' },
                { value: 'in', label: 'Cash In' },
                { value: 'out', label: 'Cash Out' },
              ]}
            />
          </Group>
        )}

        {showSort && (
          <Group label="Sort by">
            <SegmentedControl
              label="Sort by"
              value={draft.sort}
              onChange={(sort) => setDraft({ ...draft, sort })}
              options={[
                { value: 'newest', label: 'Newest first' },
                { value: 'oldest', label: 'Oldest first' },
              ]}
            />
          </Group>
        )}
      </div>
    </Sheet>
  );
}

function Group({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 text-[12.5px] font-semibold uppercase tracking-[0.07em] text-ink-3">{label}</h3>
      {children}
      {hint && <p className="mt-2 text-[12px] leading-relaxed text-ink-3">{hint}</p>}
    </section>
  );
}
