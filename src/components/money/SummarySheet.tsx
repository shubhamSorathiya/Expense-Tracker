import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/primitives';
import { formatMoney, type CurrencyConfig } from '../../domain/money';
import type { Totals } from '../../domain/types';

export function SummarySheet({
  open,
  onClose,
  totals,
  currency,
  periodLabel,
}: {
  open: boolean;
  onClose: () => void;
  totals: Totals;
  currency: CurrencyConfig;
  periodLabel: string;
}) {
  const rows: Array<[string, string, string?]> = [
    ['Total Cash In', formatMoney(totals.cashIn, currency), 'var(--cash-in)'],
    ['Total Cash Out', formatMoney(totals.cashOut, currency), 'var(--cash-out)'],
    ['Records', String(totals.count)],
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Summary"
      subtitle={periodLabel}
      footer={
        <Button block onClick={onClose}>
          Got it
        </Button>
      }
    >
      <div className="pb-4">
        <div className="rounded-[20px] bg-surface-2 p-5 text-center">
          <div className="text-[12.5px] text-ink-2">Net amount</div>
          <div
            className="tnum mt-1.5 text-[30px] font-bold leading-none tracking-[-0.03em]"
            style={{ color: totals.net < 0 ? 'var(--cash-out)' : totals.net > 0 ? 'var(--cash-in)' : 'var(--ink)' }}
          >
            {formatMoney(totals.net, currency)}
          </div>
          <p className="mt-2.5 text-[12px] text-ink-3">Cash in minus cash out, for this period only.</p>
        </div>

        <dl className="mt-4 divide-y divide-line">
          {rows.map(([label, value, colour]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-[14px] text-ink-2">{label}</dt>
              <dd className="tnum text-[15px] font-bold" style={colour ? { color: colour } : undefined}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Sheet>
  );
}
