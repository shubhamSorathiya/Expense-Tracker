import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CategoryBadge } from '../../components/ui/Icon';
import { SegmentedControl } from '../../components/ui/primitives';
import { IconCheck, IconChevronDown, IconPlus } from '../../components/ui/icons-ui';
import type { Collection, CollectionKind } from '../../domain/types';

type Tab = 'all' | CollectionKind;

export function CategoryPicker({
  collections,
  value,
  onChange,
  onCreateNew,
  error,
}: {
  collections: Collection[];
  value: string | null;
  onChange: (id: string) => void;
  onCreateNew: () => void;
  error?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('all');

  const selected = collections.find((c) => c.id === value) ?? null;
  const shown = useMemo(
    () => (tab === 'all' ? collections : collections.filter((c) => c.kind === tab)),
    [collections, tab],
  );

  return (
    <div>
      <span className="mb-1.5 block text-[12.5px] font-medium text-ink-2">Collection</span>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex h-[52px] w-full items-center gap-3 rounded-field border bg-surface-2 px-3 text-left transition"
        style={{ borderColor: error ? 'var(--cash-out)' : 'var(--line)' }}
      >
        {selected ? (
          <>
            <CategoryBadge icon={selected.icon} color={selected.color} size={34} />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{selected.name}</span>
          </>
        ) : (
          <span className="min-w-0 flex-1 text-[15px] text-ink-3">Choose a collection</span>
        )}
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="shrink-0 text-ink-3">
          <IconChevronDown size={18} />
        </motion.span>
      </button>

      {error && <p className="mt-1.5 text-[11.5px]" style={{ color: 'var(--cash-out)' }}>{error}</p>}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 0.8, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 rounded-field border border-line bg-surface-2 p-2.5">
              <SegmentedControl
                size="sm"
                label="Collection kind"
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'prebuilt', label: 'Built-in' },
                  { value: 'owned', label: 'My own' },
                ]}
              />

              <ul className="no-scrollbar mt-2.5 max-h-[232px] space-y-1 overflow-y-auto overscroll-contain">
                {shown.map((c) => {
                  const active = c.id === value;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onChange(c.id);
                          setOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-[14px] px-2 py-2 text-left transition ${
                          active ? 'bg-surface-3' : 'hover:bg-surface-3'
                        }`}
                      >
                        <CategoryBadge icon={c.icon} color={c.color} size={30} />
                        <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{c.name}</span>
                        {active && <IconCheck size={15} className="shrink-0" />}
                      </button>
                    </li>
                  );
                })}

                {shown.length === 0 && (
                  <li className="px-2 py-5 text-center text-[13px] text-ink-3">
                    No collections here yet.
                  </li>
                )}
              </ul>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onCreateNew();
                }}
                className="mt-2 flex w-full items-center gap-2.5 rounded-[14px] border border-dashed border-line-strong px-3 py-2.5 text-[13.5px] font-semibold text-ink-2 transition hover:text-ink"
              >
                <IconPlus size={16} />
                New collection
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
