import { useMemo, useState } from 'react';
import { Screen } from '../../components/layout/Screen';
import { BackToTop } from '../../components/layout/BackToTop';
import { Card, SectionTitle, SegmentedControl } from '../../components/ui/primitives';
import { EmptyState } from '../../components/ui/EmptyState';
import { OverviewCard } from '../../components/money/OverviewCard';
import { ActivityChart } from '../../components/charts/ActivityChart';
import { CategoryBreakdown } from '../../components/charts/CategoryBreakdown';
import { FilterButton } from '../../components/filters/FilterButton';
import { FilterSheet } from '../../components/filters/FilterSheet';
import { PeriodPicker } from '../../components/filters/PeriodPicker';
import { IconSparkle } from '../../components/ui/icons-ui';
import { useDb, useNow, useQuery } from '../../store/db';
import { useFilters } from '../../store/ui';
import {
  activityBounds,
  bucketSeries,
  categoryBreakdown,
  totals as computeTotals,
} from '../../data/repo';
import { bucketCaption, buildBuckets, chooseBucketUnit, periodLabel, resolvePeriod } from '../../domain/period';
import { DEFAULT_FILTER, type RecordType } from '../../domain/types';
import { formatMoney } from '../../domain/money';

/**
 * Insights.
 *
 * The reference app has no filter here at all — the charts always showed the
 * current week and all-time spend. One period control now scopes every number
 * on the screen: the totals, the activity bars and the category split, so
 * nothing on the page is describing a different stretch of time than its
 * neighbour.
 */
export function AnalysisScreen() {
  const now = useNow();
  const currency = useDb((s) => s.currency);
  const period = useFilters((s) => s.analysis);
  const setPeriod = useFilters((s) => s.setAnalysis);

  const [filterOpen, setFilterOpen] = useState(false);
  const [side, setSide] = useState<RecordType>('out');

  const filter = useMemo(() => ({ ...DEFAULT_FILTER, period }), [period]);

  const totals = useQuery((e) => computeTotals(e, filter, now), [filter, now], {
    cashIn: 0,
    cashOut: 0,
    net: 0,
    count: 0,
  });

  const bounds = useQuery((e) => activityBounds(e), [now], null);

  // "All time" has no intrinsic range, so frame it by the data that exists.
  const range = useMemo(() => {
    const resolved = resolvePeriod(period, now);
    if (resolved) return resolved;
    if (!bounds) return { from: now - 6 * 86_400_000, to: now + 1 };
    return { from: bounds.from, to: bounds.to + 1 };
  }, [period, now, bounds]);

  const buckets = useMemo(() => buildBuckets(range, now), [range, now]);
  const points = useQuery((e) => bucketSeries(e, filter, buckets, now), [filter, buckets, now], []);
  const slices = useQuery((e) => categoryBreakdown(e, filter, side, now), [filter, side, now], []);

  const sideTotal = side === 'out' ? totals.cashOut : totals.cashIn;
  const label = periodLabel(period, now);
  const filtered = period.key !== 'all';

  return (
    <>
      <Screen>
        <header className="flex items-end justify-between gap-3 py-4">
          <div className="min-w-0">
            <h1 className="text-[27px] font-bold leading-tight tracking-[-0.025em]">Insights</h1>
            <p className="mt-0.5 truncate text-[13px] text-ink-2">{label}</p>
          </div>
          <FilterButton count={filtered ? 1 : 0} onClick={() => setFilterOpen(true)} label="Change period" />
        </header>

        {/* One control row above everything it scopes. */}
        <Card className="mb-5 p-4">
          <PeriodPicker value={period} onChange={setPeriod} now={now} />
        </Card>

        <OverviewCard
          totals={totals}
          currency={currency}
          periodLabel={label}
          label="Net for period"
          filtered={filtered}
        />

        <Card className="mt-5 p-5">
          <ActivityChart points={points} currency={currency} caption={bucketCaption(chooseBucketUnit(range))} />
        </Card>

        <div className="mt-7">
          <SectionTitle>Where it went</SectionTitle>

          <SegmentedControl
            label="Breakdown side"
            value={side}
            onChange={setSide}
            options={[
              { value: 'out', label: 'Spending' },
              { value: 'in', label: 'Income' },
            ]}
            className="mb-4"
          />

          <Card className="p-5">
            {slices.length === 0 ? (
              <EmptyState
                compact
                icon={<IconSparkle size={40} />}
                title={side === 'out' ? 'No spending in this period' : 'No income in this period'}
                body="Widen the period above, or add a record to see the split."
              />
            ) : (
              <CategoryBreakdown
                slices={slices}
                total={sideTotal}
                currency={currency}
                title={side === 'out' ? 'Spending by collection' : 'Income by collection'}
                subtitle={`${label} · ${formatMoney(sideTotal, currency)} across ${slices.length} collection${
                  slices.length === 1 ? '' : 's'
                }`}
              />
            )}
          </Card>
        </div>

        <p className="mt-6 text-center text-[12px] leading-relaxed text-ink-3">
          Every figure on this screen covers {label.toLowerCase()}.
        </p>
      </Screen>

      <BackToTop />

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        value={filter}
        onApply={(next) => setPeriod(next.period)}
        showSort={false}
        showType={false}
        now={now}
      />
    </>
  );
}
