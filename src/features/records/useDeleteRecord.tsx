import { useCallback } from 'react';
import { create } from 'zustand';
import { Dialog } from '../../components/ui/Sheet';
import { Button } from '../../components/ui/primitives';
import { IconWarning } from '../../components/ui/icons-ui';
import { deleteRecord, restoreRecord } from '../../data/repo';
import { formatMoney } from '../../domain/money';
import { useDb, useMutate } from '../../store/db';
import { toast } from '../../store/ui';
import type { TxRecordView } from '../../domain/types';

interface PendingDelete {
  record: TxRecordView | null;
  ask: (record: TxRecordView) => void;
  cancel: () => void;
}

const usePending = create<PendingDelete>((set) => ({
  record: null,
  ask: (record) => set({ record }),
  cancel: () => set({ record: null }),
}));

/** Opens the confirmation dialog for a record. */
export function useDeleteRecord(): (record: TxRecordView) => void {
  const ask = usePending((s) => s.ask);
  return useCallback((record: TxRecordView) => ask(record), [ask]);
}

/** Mounted once at the app root. */
export function DeleteRecordDialog() {
  const record = usePending((s) => s.record);
  const cancel = usePending((s) => s.cancel);
  const mutate = useMutate();
  const currency = useDb((s) => s.currency);

  const run = async () => {
    if (!record) return;
    const removed = await mutate((e) => deleteRecord(e, record.id));
    cancel();
    if (!removed) {
      toast('That record was already gone.', 'error');
      return;
    }
    toast(`Deleted “${removed.description}”`, 'success', {
      label: 'Undo',
      run: () => {
        void mutate((e) => restoreRecord(e, removed)).then(() => toast('Record restored', 'success'));
      },
    });
  };

  return (
    <Dialog
      open={record != null}
      onClose={cancel}
      icon={
        <span
          className="grid size-12 place-items-center rounded-full"
          style={{ background: 'var(--cash-out-bg)', color: 'var(--cash-out)' }}
        >
          <IconWarning size={24} />
        </span>
      }
      title="Delete this record?"
      description={
        record ? (
          <>
            “{record.description}” for{' '}
            <span className="tnum font-semibold text-ink">{formatMoney(record.amountMinor, currency)}</span> will be
            removed. You can undo this right after.
          </>
        ) : null
      }
    >
      <Button variant="secondary" block onClick={cancel}>
        Cancel
      </Button>
      <Button variant="danger" block onClick={() => void run()}>
        Delete
      </Button>
    </Dialog>
  );
}
