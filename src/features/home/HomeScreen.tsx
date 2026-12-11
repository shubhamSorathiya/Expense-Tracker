import { useEffect, useState } from 'react';
import { Screen } from '../../components/layout/Screen';
import { ProfileHeader } from '../../components/layout/ProfileHeader';
import { BackToTop } from '../../components/layout/BackToTop';
import { OverviewCard } from '../../components/money/OverviewCard';
import { SummarySheet } from '../../components/money/SummarySheet';
import { RecordList } from '../../components/records/RecordList';
import { FilterButton } from '../../components/filters/FilterButton';
import { FilterSheet } from '../../components/filters/FilterSheet';
import { ActiveFilterChips } from '../../components/filters/ActiveFilterChips';
import { Button, SectionTitle } from '../../components/ui/primitives';
import { EmptyState } from '../../components/ui/EmptyState';
import { useDb, useNow, useQuery } from '../../store/db';
import { useFilters, useSheets } from '../../store/ui';
import { useDeleteRecord } from '../records/useDeleteRecord';
import { BackupNudge } from '../sync/BackupNudge';
import { countRecords, listRecords, totals as computeTotals } from '../../data/repo';
import { periodLabel } from '../../domain/period';
import { countActiveFilters } from '../../domain/types';

const PAGE = 20;

export function HomeScreen() {
  const now = useNow();
  const currency = useDb((s) => s.currency);
  const filter = useFilters((s) => s.home);
  const setFilter = useFilters((s) => s.setHome);
  const openRecordDetails = useSheets((s) => s.openRecordDetails);
  const openRecordEditor = useSheets((s) => s.openRecordEditor);
  const confirmDelete = useDeleteRecord();

  const [limit, setLimit] = useState(PAGE);
  const [filterOpen, setFilterOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  // A new filter always starts from the top of the list.
  useEffect(() => setLimit(PAGE), [filter]);

  /* Both of these read from the SAME filter — the headline numbers and the
     list below can never describe different slices of the ledger. */
  const totals = useQuery((e) => computeTotals(e, filter, now), [filter, now], {
    cashIn: 0,
    cashOut: 0,
    net: 0,
    count: 0,
  });
  const records = useQuery((e) => listRecords(e, filter, { limit, now }), [filter, limit, now], []);
  const total = useQuery((e) => countRecords(e, filter, now), [filter, now], 0);

  const activeCount = countActiveFilters(filter);
  const hasAny = useQuery((e) => countRecords(e, { ...filter, period: { key: 'all' }, type: 'all' }, now), [now], 0);

  return (
    <>
      <Screen>
        <ProfileHeader />

        <OverviewCard
          totals={totals}
          currency={currency}
          periodLabel={periodLabel(filter.period, now)}
          filtered={activeCount > 0}
          onOpenSummary={() => setSummaryOpen(true)}
        />

        <BackupNudge recordCount={hasAny} />

        <div className="mt-7">
          <SectionTitle
            action={<FilterButton count={activeCount} onClick={() => setFilterOpen(true)} label="Filter transactions" />}
          >
            Recent Activity
          </SectionTitle>

          <ActiveFilterChips filter={filter} onChange={setFilter} now={now} />

          {records.length === 0 ? (
            <EmptyState
              title={hasAny === 0 ? 'No activity yet' : 'Nothing matches this filter'}
              body={
                hasAny === 0
                  ? 'Tap the + button below to record your first cash in or cash out.'
                  : 'Try a wider time period, or clear the filter to see everything.'
              }
              action={
                hasAny === 0 ? (
                  <Button onClick={() => openRecordEditor()}>Add a record</Button>
                ) : (
                  <Button variant="secondary" onClick={() => setFilter({ ...filter, period: { key: 'all' }, type: 'all' })}>
                    Clear filter
                  </Button>
                )
              }
            />
          ) : (
            <>
              <RecordList
                records={records}
                currency={currency}
                onOpen={openRecordDetails}
                onDelete={confirmDelete}
                now={now}
              />

              {records.length < total && (
                <Button variant="secondary" block className="mt-4" onClick={() => setLimit((l) => l + PAGE)}>
                  Load more · {total - records.length} left
                </Button>
              )}

              <p className="mt-5 text-center text-[12px] text-ink-3">
                Showing {records.length} of {total} record{total === 1 ? '' : 's'}
              </p>
            </>
          )}
        </div>
      </Screen>

      <BackToTop />

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        value={filter}
        onApply={setFilter}
        now={now}
      />

      <SummarySheet
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        totals={totals}
        currency={currency}
        periodLabel={periodLabel(filter.period, now)}
      />
    </>
  );
}
