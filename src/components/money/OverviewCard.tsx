import { motion } from 'motion/react';
import { Card } from '../ui/primitives';
import { IconArrowDownLeft, IconArrowUpRight, IconChevronRight } from '../ui/icons-ui';
import { fitMoney } from './Amount';
import { formatMoney, type CurrencyConfig } from '../../domain/money';
import type { Totals } from '../../domain/types';

/** Shrink the headline as it gets longer so it never wraps or clips. */
function headlineSize(text: string): string {
  if (text.length <= 10) return 'clamp(2.1rem, 11vw, 2.75rem)';
  if (text.length <= 13) return 'clamp(1.8rem, 9vw, 2.3rem)';
  if (text.length <= 16) return 'clamp(1.5rem, 7.5vw, 1.95rem)';
  return 'clamp(1.25rem, 6vw, 1.6rem)';
}

/**
 * The headline balance.
 *
 * Everything here is computed from the *active filter*, which is the whole
 * point: in the reference app the filter moved the list below while these
 * three numbers silently kept reporting all-time totals. The period is printed
 * right under the word "Overview" so a filtered number can never be mistaken
 * for an all-time one.
 */
export function OverviewCard({
  totals,
  currency,
  periodLabel,
  label = 'Overview',
  onOpenSummary,
  filtered,
}: {
  totals: Totals;
  currency: CurrencyConfig;
  periodLabel: string;
  label?: string;
  onOpenSummary?: () => void;
  filtered: boolean;
}) {
  const net = formatMoney(totals.net, currency);

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={onOpenSummary}
        disabled={!onOpenSummary}
        className="block w-full px-5 pb-4 pt-5 text-center disabled:cursor-default"
      >
        <div className="flex items-center justify-center gap-1.5">
          <span className="text-[13px] font-medium text-ink-2">{label}</span>
          {onOpenSummary && <IconChevronRight size={14} className="text-ink-3" />}
        </div>

        <div
          className="mt-1 flex items-center justify-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.07em]"
          style={{ color: filtered ? 'var(--ink)' : 'var(--ink-3)' }}
        >
          {filtered && <span className="size-1.5 rounded-full" style={{ background: 'var(--cash-in)' }} />}
          {periodLabel}
        </div>

        <motion.div
          key={net}
          initial={{ opacity: 0.4, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="tnum mt-2.5 font-bold leading-none tracking-[-0.03em]"
          style={{ fontSize: headlineSize(net) }}
        >
          {net}
        </motion.div>
      </button>

      <div className="grid grid-cols-2 gap-2.5 px-4 pb-4">
        <Tile kind="in" minor={totals.cashIn} currency={currency} />
        <Tile kind="out" minor={totals.cashOut} currency={currency} />
      </div>
    </Card>
  );
}

function Tile({ kind, minor, currency }: { kind: 'in' | 'out'; minor: number; currency: CurrencyConfig }) {
  const isIn = kind === 'in';
  const colour = isIn ? 'var(--cash-in)' : 'var(--cash-out)';
  const bg = isIn ? 'var(--cash-in-bg)' : 'var(--cash-out-bg)';
  const text = fitMoney(minor, currency, 12);
  const full = formatMoney(minor, currency);

  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-[18px] bg-surface-2 p-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full" style={{ background: bg, color: colour }}>
        {isIn ? <IconArrowDownLeft size={17} /> : <IconArrowUpRight size={17} />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[11.5px] font-medium text-ink-2">{isIn ? 'Cash In' : 'Cash Out'}</div>
        <div className="tnum truncate text-[15px] font-bold leading-tight" title={text === full ? undefined : full}>
          {text}
        </div>
      </div>
    </div>
  );
}
