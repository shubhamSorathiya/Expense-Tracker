import { Sheet } from '../../components/ui/Sheet';
import { Button } from '../../components/ui/primitives';
import { CategoryBadge } from '../../components/ui/Icon';
import { IconPencil, IconTrash } from '../../components/ui/icons-ui';
import { formatSigned } from '../../domain/money';
import { formatDate, formatTime } from '../../lib/dates';
import { useDb } from '../../store/db';
import { useSheets } from '../../store/ui';
import { useDeleteRecord } from './useDeleteRecord';

export function RecordDetailsSheet() {
  const record = useSheets((s) => s.recordDetails);
  const close = useSheets((s) => s.closeRecordDetails);
  const openEditor = useSheets((s) => s.openRecordEditor);
  const currency = useDb((s) => s.currency);
  const confirmDelete = useDeleteRecord();

  const isIn = record?.type === 'in';
  const colour = isIn ? 'var(--cash-in)' : 'var(--cash-out)';

  const rows: Array<[string, string]> = record
    ? [
        ['Type', isIn ? 'Cash In' : 'Cash Out'],
        ['Collection', record.collectionName],
        ['Date', formatDate(record.occurredAt)],
        ['Time', formatTime(record.occurredAt)],
        ['Added', `${formatDate(record.createdAt)}, ${formatTime(record.createdAt)}`],
        ...(record.updatedAt > record.createdAt + 1000
          ? ([['Last edited', `${formatDate(record.updatedAt)}, ${formatTime(record.updatedAt)}`]] as Array<[string, string]>)
          : []),
      ]
    : [];

  return (
    <Sheet
      open={record != null}
      onClose={close}
      title="Record details"
      footer={
        record && (
          <div className="flex gap-3">
            <Button
              variant="secondary"
              block
              onClick={() => {
                const target = record;
                close();
                confirmDelete(target);
              }}
            >
              <IconTrash size={16} />
              Delete
            </Button>
            <Button block onClick={() => openEditor({ record })}>
              <IconPencil size={16} />
              Edit
            </Button>
          </div>
        )
      }
    >
      {record && (
        <div className="pb-4">
          <div className="flex flex-col items-center py-2 text-center">
            <CategoryBadge icon={record.collectionIcon} color={record.collectionColor} size={56} />
            <div
              className="tnum mt-4 text-[32px] font-bold leading-none tracking-[-0.03em]"
              style={{ color: colour }}
            >
              {formatSigned(record.amountMinor, record.type, currency)}
            </div>
            <div className="mt-2 max-w-full truncate text-[15px] font-medium text-ink-2">{record.description}</div>
          </div>

          <dl className="mt-5 divide-y divide-line rounded-[18px] bg-surface-2 px-4">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-3.5">
                <dt className="shrink-0 text-[13.5px] text-ink-2">{label}</dt>
                <dd className="truncate text-[13.5px] font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Sheet>
  );
}
