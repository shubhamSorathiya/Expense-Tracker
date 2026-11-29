import { useEffect, useMemo, useState } from 'react';
import { useMeasure } from '../../hooks/useMeasure';
import { formatCompact, formatMoney, type CurrencyConfig } from '../../domain/money';
import type { BucketPoint } from '../../data/repo';
import { formatDate } from '../../lib/dates';

const PLOT_H = 132;
const AXIS_H = 22;
const TOP_PAD = 16; // room for the scale label above the tallest bar
const MIN_STUB = 2; // a zero bar still shows a tick so the day is not "missing"

/** Rounded at the data end, square where it meets the baseline. */
function barPath(x: number, w: number, h: number, baseY: number): string {
  const r = Math.min(w / 2, 4, h);
  const y = baseY - h;
  if (h <= r) return `M${x} ${baseY}h${w}v${-h}h${-w}z`;
  return `M${x} ${baseY}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}V${baseY}z`;
}

/**
 * Cash in and cash out per bucket.
 *
 * Two series on ONE axis — never a second y-scale, which would invent a
 * relationship between them. Selecting a bar fills the readout below rather
 * than hiding the numbers behind a hover tooltip, so every value is reachable
 * by touch, keyboard and screen reader.
 */
export function ActivityChart({
  points,
  currency,
  caption,
}: {
  points: BucketPoint[];
  currency: CurrencyConfig;
  caption: string;
}) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [selected, setSelected] = useState<number | null>(null);

  const defaultIndex = useMemo(() => {
    const current = points.findIndex((p) => p.bucket.isCurrent);
    if (current >= 0) return current;
    for (let i = points.length - 1; i >= 0; i -= 1) {
      if (points[i].cashIn > 0 || points[i].cashOut > 0) return i;
    }
    return points.length - 1;
  }, [points]);

  useEffect(() => setSelected(null), [points]);

  const index = selected ?? defaultIndex;
  const active = points[index];
  const max = Math.max(1, ...points.flatMap((p) => [p.cashIn, p.cashOut]));
  const hasData = points.some((p) => p.cashIn > 0 || p.cashOut > 0);

  const n = points.length;
  const group = n > 0 ? width / n : 0;
  const barW = Math.max(3, Math.min(9, (group - 7) / 2));
  const gap = 2; // surface gap between the paired bars

  return (
    <div>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold tracking-[-0.01em]">Activity</h3>
          <p className="mt-0.5 text-[12px] text-ink-2">{caption}</p>
        </div>
        <Legend />
      </div>

      <div ref={ref} className="relative w-full select-none">
        {width > 0 && (
          <svg
            width={width}
            height={TOP_PAD + PLOT_H + AXIS_H}
            role="group"
            aria-label="Cash in and cash out per period"
            style={{ display: 'block' }}
          >
            {/* Scale reference: a hairline where the tallest bar tops out, so
                magnitude is readable without tapping anything. */}
            <line
              x1={0}
              x2={width}
              y1={TOP_PAD + 8.5}
              y2={TOP_PAD + 8.5}
              stroke="var(--grid)"
              strokeWidth={1}
            />
            <text x={0} y={TOP_PAD - 4} fontSize={10.5} fill="var(--ink-3)" className="tnum">
              {formatCompact(max, currency)}
            </text>

            <line
              x1={0}
              x2={width}
              y1={TOP_PAD + PLOT_H + 0.5}
              y2={TOP_PAD + PLOT_H + 0.5}
              stroke="var(--baseline)"
              strokeWidth={1}
            />

            {points.map((p, i) => {
              const cx = i * group + group / 2;
              const inH = p.cashIn > 0 ? Math.max(MIN_STUB, (p.cashIn / max) * (PLOT_H - 8)) : MIN_STUB;
              const outH = p.cashOut > 0 ? Math.max(MIN_STUB, (p.cashOut / max) * (PLOT_H - 8)) : MIN_STUB;
              const isActive = i === index;

              return (
                <g key={p.bucket.key}>
                  {isActive && (
                    <rect
                      x={i * group}
                      y={TOP_PAD}
                      width={group}
                      height={PLOT_H}
                      rx={10}
                      fill="var(--surface-2)"
                    />
                  )}

                  <path
                    d={barPath(cx - barW - gap / 2, barW, inH, TOP_PAD + PLOT_H)}
                    fill="var(--cash-in)"
                    opacity={p.cashIn > 0 ? (isActive ? 1 : 0.85) : 0.22}
                  />
                  <path
                    d={barPath(cx + gap / 2, barW, outH, TOP_PAD + PLOT_H)}
                    fill="var(--cash-out)"
                    opacity={p.cashOut > 0 ? (isActive ? 1 : 0.85) : 0.22}
                  />

                  {p.bucket.showLabel && (
                    <text
                      x={cx}
                      y={TOP_PAD + PLOT_H + 15}
                      textAnchor="middle"
                      className="tnum"
                      fontSize={11}
                      fill={isActive ? 'var(--ink)' : 'var(--ink-3)'}
                      fontWeight={isActive ? 700 : 500}
                    >
                      {p.bucket.label}
                    </text>
                  )}

                  {/* Hit target spans the whole group and is at least 24px wide. */}
                  <rect
                    x={i * group}
                    y={0}
                    width={Math.max(group, 24)}
                    height={TOP_PAD + PLOT_H + AXIS_H}
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`${p.bucket.label}: cash in ${formatMoney(p.cashIn, currency)}, cash out ${formatMoney(p.cashOut, currency)}`}
                    onClick={() => setSelected(i)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelected(i);
                      }
                    }}
                    style={{ cursor: 'pointer', outlineOffset: -2 }}
                  />
                </g>
              );
            })}
          </svg>
        )}

        {!hasData && (
          <div className="pointer-events-none absolute inset-x-0 top-[62px] text-center text-[12.5px] text-ink-3">
            Nothing recorded in this period
          </div>
        )}
      </div>

      {active && (
        <div className="mt-3 flex items-center gap-3 rounded-[18px] bg-surface-2 px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] text-ink-2">{formatDate(active.bucket.from)}</div>
            <div className="mt-0.5 text-[12.5px] font-semibold text-ink-2">Selected</div>
          </div>
          <Readout label="Cash In" minor={active.cashIn} colour="var(--cash-in)" currency={currency} />
          <Readout label="Cash Out" minor={active.cashOut} colour="var(--cash-out)" currency={currency} />
        </div>
      )}
    </div>
  );
}

function Readout({
  label,
  minor,
  colour,
  currency,
}: {
  label: string;
  minor: number;
  colour: string;
  currency: CurrencyConfig;
}) {
  return (
    <div className="min-w-0 text-right">
      <div className="flex items-center justify-end gap-1.5 text-[11.5px] text-ink-2">
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: colour }} />
        {label}
      </div>
      <div className="tnum mt-0.5 truncate text-[13.5px] font-bold" style={{ color: colour }}>
        {formatMoney(minor, currency)}
      </div>
    </div>
  );
}

function Legend() {
  return (
    <ul className="flex shrink-0 items-center gap-3 text-[11.5px] text-ink-2">
      {[
        ['Cash In', 'var(--cash-in)'],
        ['Cash Out', 'var(--cash-out)'],
      ].map(([label, colour]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: colour }} />
          {label}
        </li>
      ))}
    </ul>
  );
}
