import { useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { CategoryBadge } from '../ui/Icon';
import { IconTrash } from '../ui/icons-ui';
import { formatSigned, type CurrencyConfig } from '../../domain/money';
import { formatRelativeDay } from '../../lib/dates';
import type { TxRecordView } from '../../domain/types';

const REVEAL = 84;

/**
 * One ledger row.
 *
 * Swipe left to reveal delete, exactly like the reference. A drag is never
 * itself destructive — it reveals a button, and the button asks for
 * confirmation, so a stray thumb on a bus cannot erase a transaction.
 */
export function RecordRow({
  record,
  currency,
  onOpen,
  onDelete,
  showCategory = true,
  now,
}: {
  record: TxRecordView;
  currency: CurrencyConfig;
  onOpen: (record: TxRecordView) => void;
  onDelete: (record: TxRecordView) => void;
  showCategory?: boolean;
  now?: number;
}) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const [open, setOpen] = useState(false);
  const dragged = useRef(false);

  const trashOpacity = useTransform(x, [-REVEAL, -24, 0], [1, 0.4, 0]);
  const isIn = record.type === 'in';

  return (
    <div className="relative">
      <motion.div
        className="absolute inset-y-0 right-0 flex w-[84px] items-center justify-center rounded-row"
        style={{ background: 'var(--cash-out)', opacity: trashOpacity }}
        aria-hidden={!open}
      >
        <button
          type="button"
          aria-label={`Delete ${record.description}`}
          onClick={() => {
            onDelete(record);
            x.set(0);
            setOpen(false);
          }}
          className="grid size-full place-items-center text-white"
        >
          <IconTrash size={20} />
        </button>
      </motion.div>

      <motion.div
        style={{ x }}
        drag={reduce ? false : 'x'}
        dragDirectionLock
        dragConstraints={{ left: -REVEAL, right: 0 }}
        dragElastic={{ left: 0.04, right: 0 }}
        onDragStart={() => {
          dragged.current = true;
        }}
        onDragEnd={(_, info) => {
          const shouldOpen = info.offset.x < -REVEAL / 2 || info.velocity.x < -450;
          x.set(shouldOpen ? -REVEAL : 0);
          setOpen(shouldOpen);
          setTimeout(() => {
            dragged.current = false;
          }, 60);
        }}
        animate={{ x: open ? -REVEAL : 0 }}
        transition={{ type: 'spring', stiffness: 520, damping: 42 }}
        className="relative"
      >
        <button
          type="button"
          onClick={() => {
            if (dragged.current) return;
            if (open) {
              x.set(0);
              setOpen(false);
              return;
            }
            onOpen(record);
          }}
          className="flex w-full items-center gap-3 rounded-row border border-line bg-surface p-3 text-left transition active:bg-surface-2"
        >
          <CategoryBadge icon={record.collectionIcon} color={record.collectionColor} />

          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold leading-tight">{record.description}</div>
            <div className="mt-1 truncate text-[12.5px] text-ink-2">
              {showCategory ? record.collectionName : formatRelativeDay(record.occurredAt, now)}
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div
              className="tnum text-[15px] font-bold leading-tight"
              style={{ color: isIn ? 'var(--cash-in)' : 'var(--cash-out)' }}
            >
              {formatSigned(record.amountMinor, record.type, currency)}
            </div>
            {showCategory && (
              <div className="tnum mt-1 text-[12px] text-ink-3">{formatRelativeDay(record.occurredAt, now)}</div>
            )}
          </div>
        </button>
      </motion.div>
    </div>
  );
}
