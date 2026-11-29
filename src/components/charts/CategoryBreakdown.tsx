import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CategoryBadge } from '../ui/Icon';
import { formatMoney, type CurrencyConfig } from '../../domain/money';
import type { CategorySlice } from '../../domain/types';

const MAX_SLICES = 6;
const SIZE = 168;
const STROKE = 20;
const GAP_DEG = 3; // 2px surface gap between neighbouring segments

interface Segment extends CategorySlice {
  isOther: boolean;
}

function fold(slices: CategorySlice[]): Segment[] {
  if (slices.length <= MAX_SLICES + 1) {
    return slices.map((s) => ({ ...s, isOther: false }));
  }
  // Past the readable ceiling the tail folds into "Other" — never a generated
  // ninth hue, which would be indistinguishable from an existing slot.
  const head = slices.slice(0, MAX_SLICES);
  const tail = slices.slice(MAX_SLICES);
  const amount = tail.reduce((sum, s) => sum + s.amount, 0);
  const share = tail.reduce((sum, s) => sum + s.share, 0);
  return [
    ...head.map((s) => ({ ...s, isOther: false })),
    {
      collectionId: '__other__',
      name: `Other (${tail.length})`,
      color: 'cat-1',
      icon: 'tag',
      amount,
      share,
      isOther: true,
    },
  ];
}

/**
 * Part-to-whole at a glance, backed by a ranked list.
 *
 * The ring answers "roughly how is it split"; the list under it answers "by
 * exactly how much", because comparing two close arcs by eye is guesswork.
 * Every value is written out, so nothing is gated behind a hover.
 */
export function CategoryBreakdown({
  slices,
  total,
  currency,
  title,
  subtitle,
}: {
  slices: CategorySlice[];
  total: number;
  currency: CurrencyConfig;
  title: string;
  subtitle: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const segments = useMemo(() => fold(slices), [slices]);

  const r = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * r;

  let cursor = 0;
  const arcs = segments.map((seg) => {
    const sweep = seg.share * 360;
    const visible = Math.max(0, sweep - (segments.length > 1 ? GAP_DEG : 0));
    const arc = { seg, start: cursor, length: visible };
    cursor += sweep;
    return arc;
  });

  const focus = active ? segments.find((s) => s.collectionId === active) : null;

  return (
    <div>
      <h3 className="text-[15px] font-bold tracking-[-0.01em]">{title}</h3>
      <p className="mt-0.5 text-[12px] text-ink-2">{subtitle}</p>

      <div className="mt-5 flex justify-center">
        <div className="relative" style={{ width: SIZE, height: SIZE }}>
          <svg width={SIZE} height={SIZE} role="img" aria-label={`${title}: ${segments.length} categories`}>
            <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
              <circle
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={r}
                fill="none"
                stroke="var(--surface-2)"
                strokeWidth={STROKE}
              />
              {arcs.map(({ seg, start, length }) => {
                const dim = active != null && active !== seg.collectionId;
                return (
                  <circle
                    key={seg.collectionId}
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={r}
                    fill="none"
                    stroke={seg.isOther ? 'var(--cat-other)' : `var(--${seg.color})`}
                    strokeWidth={STROKE}
                    strokeLinecap="butt"
                    strokeDasharray={`${(length / 360) * circumference} ${circumference}`}
                    strokeDashoffset={-(start / 360) * circumference}
                    opacity={dim ? 0.25 : 1}
                    style={{ transition: 'opacity 160ms' }}
                  />
                );
              })}
            </g>
          </svg>

          <div className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center">
            <motion.div key={focus?.collectionId ?? 'total'} initial={{ opacity: 0.3 }} animate={{ opacity: 1 }}>
              <div className="truncate text-[11.5px] font-medium text-ink-2">{focus ? focus.name : 'Total'}</div>
              <div className="tnum mt-1 text-[19px] font-bold leading-none tracking-[-0.02em]">
                {formatMoney(focus ? focus.amount : total, currency)}
              </div>
              {focus && (
                <div className="tnum mt-1 text-[12px] text-ink-2">{Math.round(focus.share * 100)}%</div>
              )}
            </motion.div>
          </div>
        </div>
      </div>

      <ul className="mt-5 space-y-1">
        {segments.map((seg) => {
          const pct = seg.share * 100;
          return (
            <li key={seg.collectionId}>
              <button
                type="button"
                onClick={() => setActive((a) => (a === seg.collectionId ? null : seg.collectionId))}
                aria-pressed={active === seg.collectionId}
                className={`flex w-full items-center gap-3 rounded-[14px] px-2 py-2 text-left transition ${
                  active === seg.collectionId ? 'bg-surface-2' : 'hover:bg-surface-2'
                }`}
              >
                {seg.isOther ? (
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-[11px] text-[11px] font-bold"
                    style={{
                      color: 'var(--cat-other)',
                      background: 'color-mix(in srgb, var(--cat-other) 15%, transparent)',
                    }}
                  >
                    +
                  </span>
                ) : (
                  <CategoryBadge icon={seg.icon} color={seg.color} size={32} />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13.5px] font-semibold">{seg.name}</span>
                    <span className="tnum shrink-0 text-[13.5px] font-bold">
                      {formatMoney(seg.amount, currency)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-3">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.max(pct, 1)}%`,
                          background: seg.isOther ? 'var(--cat-other)' : `var(--${seg.color})`,
                        }}
                      />
                    </span>
                    <span className="tnum shrink-0 text-[11.5px] text-ink-2">{pct.toFixed(pct < 10 ? 1 : 0)}%</span>
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
