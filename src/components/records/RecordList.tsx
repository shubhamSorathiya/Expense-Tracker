import { AnimatePresence, motion } from 'motion/react';
import { RecordRow } from './RecordRow';
import type { CurrencyConfig } from '../../domain/money';
import type { TxRecordView } from '../../domain/types';

export function RecordList({
  records,
  currency,
  onOpen,
  onDelete,
  showCategory = true,
  now,
}: {
  records: TxRecordView[];
  currency: CurrencyConfig;
  onOpen: (r: TxRecordView) => void;
  onDelete: (r: TxRecordView) => void;
  showCategory?: boolean;
  now?: number;
}) {
  return (
    <ul className="space-y-2.5">
      <AnimatePresence initial={false} mode="popLayout">
        {records.map((record) => (
          <motion.li
            key={record.id}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 44 }}
          >
            <RecordRow
              record={record}
              currency={currency}
              onOpen={onOpen}
              onDelete={onDelete}
              showCategory={showCategory}
              now={now}
            />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
