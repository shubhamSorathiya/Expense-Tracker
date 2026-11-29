import { useEffect, useMemo, useState } from 'react';
import { Sheet } from '../../components/ui/Sheet';
import { Button, Field, SegmentedControl } from '../../components/ui/primitives';
import { CategoryPicker } from './CategoryPicker';
import { createRecord, listCollections, updateRecord } from '../../data/repo';
import { parseAmount, sanitizeAmountInput, formatMoney } from '../../domain/money';
import { fromDateInput, toDateInput, toTimeInput, withTime } from '../../lib/dates';
import { useDb, useMutate, useQuery } from '../../store/db';
import { toast, useSheets } from '../../store/ui';
import type { RecordType } from '../../domain/types';

const MAX_DESCRIPTION = 40;
const QUICK = [100, 500, 1000, 5000];

interface FormErrors {
  description?: string;
  amount?: string;
  collection?: string;
}

export function RecordEditorSheet() {
  const { open, record, defaults } = useSheets((s) => s.recordEditor);
  const close = useSheets((s) => s.closeRecordEditor);
  const openCollectionEditor = useSheets((s) => s.openCollectionEditor);
  const currency = useDb((s) => s.currency);
  const mutate = useMutate();

  const collections = useQuery((e) => listCollections(e), [], []);

  const [type, setType] = useState<RecordType>('out');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [day, setDay] = useState<number>(Date.now());
  const [time, setTime] = useState<string>(toTimeInput(Date.now()));
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const isEdit = record != null;

  // Reset the form each time the sheet opens, never while it is open.
  useEffect(() => {
    if (!open) return;
    const now = Date.now();
    if (record) {
      setType(record.type);
      setDescription(record.description);
      setAmount((record.amountMinor / 10 ** currency.minorUnits).toFixed(currency.minorUnits).replace(/\.?0+$/, ''));
      setCollectionId(record.collectionId);
      setDay(record.occurredAt);
      setTime(toTimeInput(record.occurredAt));
    } else {
      setType(defaults.type ?? 'out');
      setDescription('');
      setAmount('');
      setCollectionId(defaults.collectionId ?? collections[0]?.id ?? null);
      setDay(now);
      setTime(toTimeInput(now));
    }
    setErrors({});
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, record]);

  // A freshly created collection should drop straight into the field.
  useEffect(() => {
    if (open && collectionId == null && collections.length > 0) setCollectionId(collections[0].id);
  }, [open, collectionId, collections]);

  const amountMinor = useMemo(() => parseAmount(amount, currency), [amount, currency]);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (description.trim().length === 0) next.description = 'Give this record a short description.';
    if (amount.trim() === '') next.amount = 'Enter an amount.';
    else if (amountMinor === null) next.amount = 'That is not a valid amount.';
    else if (amountMinor <= 0) next.amount = 'The amount must be more than zero.';
    if (!collectionId) next.collection = 'Pick a collection.';
    return next;
  };

  const submit = async () => {
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    const payload = {
      collectionId: collectionId!,
      type,
      amountMinor: amountMinor!,
      description: description.trim(),
      occurredAt: withTime(day, time),
    };

    try {
      if (isEdit) {
        await mutate((e) => updateRecord(e, record!.id, payload));
        toast('Record updated');
      } else {
        await mutate((e) => createRecord(e, payload));
        toast('Record created');
      }
      close();
    } catch (error) {
      setSaving(false);
      toast((error as Error).message || 'Could not save that record.', 'error');
    }
  };

  const bumpBy = (rupees: number) => {
    const current = amountMinor ?? 0;
    const next = current + rupees * 10 ** currency.minorUnits;
    setAmount((next / 10 ** currency.minorUnits).toFixed(currency.minorUnits).replace(/\.?0+$/, ''));
    setErrors((e) => ({ ...e, amount: undefined }));
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={isEdit ? 'Edit record' : 'Add record'}
      subtitle={isEdit ? 'Changes apply to your balance straight away.' : undefined}
      maxHeight="94dvh"
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" block onClick={close}>
            Cancel
          </Button>
          <Button block onClick={() => void submit()} disabled={saving}>
            {isEdit ? 'Save changes' : 'Add record'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 pb-4">
        <SegmentedControl
          label="Record type"
          value={type}
          onChange={setType}
          options={[
            { value: 'in', label: 'Cash In (+)' },
            { value: 'out', label: 'Cash Out (−)' },
          ]}
        />

        <Field
          label="Description"
          placeholder="e.g. Lunch, Office rent"
          value={description}
          maxLength={MAX_DESCRIPTION}
          error={errors.description}
          counter={`${description.length}/${MAX_DESCRIPTION}`}
          autoComplete="off"
          onChange={(e) => {
            setDescription(e.target.value.slice(0, MAX_DESCRIPTION));
            setErrors((x) => ({ ...x, description: undefined }));
          }}
        />

        <div>
          <Field
            label="Amount"
            placeholder="0"
            inputMode="decimal"
            value={amount}
            error={errors.amount}
            prefix={<span className="text-[15px] font-semibold">{currency.symbol}</span>}
            inputClassName="tnum font-semibold"
            counter={amountMinor != null && amountMinor > 0 ? formatMoney(amountMinor, currency) : undefined}
            autoComplete="off"
            onChange={(e) => {
              setAmount(sanitizeAmountInput(e.target.value, currency));
              setErrors((x) => ({ ...x, amount: undefined }));
            }}
          />
          <div className="-mt-1 flex gap-2">
            {QUICK.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => bumpBy(q)}
                className="tnum h-9 min-w-0 flex-1 rounded-full border border-line bg-surface-2 text-[12.5px] font-semibold text-ink-2 transition hover:text-ink active:scale-95"
              >
                +{currency.symbol}
                {q.toLocaleString(currency.locale)}
              </button>
            ))}
          </div>
        </div>

        <CategoryPicker
          collections={collections}
          value={collectionId}
          onChange={(id) => {
            setCollectionId(id);
            setErrors((x) => ({ ...x, collection: undefined }));
          }}
          onCreateNew={openCollectionEditor}
          error={errors.collection}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-ink-2">Date</span>
            <input
              type="date"
              value={toDateInput(day)}
              onChange={(e) => {
                const ts = fromDateInput(e.target.value);
                if (ts !== null) setDay(ts);
              }}
              className="tnum h-[52px] w-full rounded-field border border-line bg-surface-2 px-3 text-[15px] outline-none focus:border-ink-3"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-ink-2">Time</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="tnum h-[52px] w-full rounded-field border border-line bg-surface-2 px-3 text-[15px] outline-none focus:border-ink-3"
            />
          </label>
        </div>

        <p className="text-[12px] leading-relaxed text-ink-3">
          Records are dated, so you can log something you spent yesterday and it lands in the right day, week and month.
        </p>
      </div>
    </Sheet>
  );
}
