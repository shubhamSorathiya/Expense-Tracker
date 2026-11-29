import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Screen } from '../../components/layout/Screen';
import { BackToTop } from '../../components/layout/BackToTop';
import { Button, IconButton, SectionTitle } from '../../components/ui/primitives';
import { EmptyState } from '../../components/ui/EmptyState';
import { CategoryBadge } from '../../components/ui/Icon';
import { OverviewCard } from '../../components/money/OverviewCard';
import { RecordList } from '../../components/records/RecordList';
import { FilterButton } from '../../components/filters/FilterButton';
import { FilterSheet } from '../../components/filters/FilterSheet';
import { ActiveFilterChips } from '../../components/filters/ActiveFilterChips';
import { IconChevronLeft, IconPencil, IconPlus } from '../../components/ui/icons-ui';
import { countRecords, getCollection, listRecords, totals as computeTotals } from '../../data/repo';
import { periodLabel } from '../../domain/period';
import { countActiveFilters } from '../../domain/types';
import { useDb, useNow, useQuery } from '../../store/db';
import { useFilters, useSheets } from '../../store/ui';
import { useDeleteRecord } from '../records/useDeleteRecord';

const PAGE = 20;

export function CollectionDetailScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const now = useNow();
  const currency = useDb((s) => s.currency);

  const base = useFilters((s) => s.collection);
  const setBase = useFilters((s) => s.setCollection);
  const openRecordDetails = useSheets((s) => s.openRecordDetails);
  const openRecordEditor = useSheets((s) => s.openRecordEditor);
  const openCollectionEditor = useSheets((s) => s.openCollectionEditor);
  const confirmDelete = useDeleteRecord();

  const [limit, setLimit] = useState(PAGE);
  const [filterOpen, setFilterOpen] = useState(false);

  const filter = useMemo(() => ({ ...base, collectionId: id }), [base, id]);
  useEffect(() => setLimit(PAGE), [filter]);

  const collection = useQuery((e) => getCollection(e, id), [id], null);
  const totals = useQuery((e) => computeTotals(e, filter, now), [filter, now], {
    cashIn: 0,
    cashOut: 0,
    net: 0,
    count: 0,
  });
  const records = useQuery((e) => listRecords(e, filter, { limit, now }), [filter, limit, now], []);
  const total = useQuery((e) => countRecords(e, filter, now), [filter, now], 0);

  const activeCount = countActiveFilters(filter);

  if (!collection) {
    return (
      <Screen>
        <EmptyState
          title="Collection not found"
          body="It may have been deleted on this device."
          action={<Button onClick={() => navigate('/collections')}>Back to collections</Button>}
        />
      </Screen>
    );
  }

  return (
    <>
      <Screen>
        <header className="flex items-center gap-3 py-4">
          <Link to="/collections" aria-label="Back to collections">
            <IconButton label="Back" onClick={() => {}} className="pointer-events-none">
              <IconChevronLeft size={19} />
            </IconButton>
          </Link>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <CategoryBadge icon={collection.icon} color={collection.color} size={38} />
            <div className="min-w-0">
              <h1 className="truncate text-[19px] font-bold leading-tight tracking-[-0.015em]">{collection.name}</h1>
              <p className="truncate text-[12px] text-ink-2">
                {collection.kind === 'prebuilt' ? 'Built-in' : 'My own'} · {total} record{total === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <IconButton label="Edit collection" onClick={() => openCollectionEditor(collection)}>
            <IconPencil size={17} />
          </IconButton>
        </header>

        <OverviewCard
          totals={totals}
          currency={currency}
          periodLabel={periodLabel(filter.period, now)}
          label="Collection net"
          filtered={activeCount > 0}
        />

        <Button
          block
          className="mt-4"
          onClick={() => openRecordEditor({ collectionId: collection.id })}
        >
          <IconPlus size={18} />
          Add record here
        </Button>

        <div className="mt-7">
          <SectionTitle
            action={<FilterButton count={activeCount} onClick={() => setFilterOpen(true)} label="Filter records" />}
          >
            Activity
          </SectionTitle>

          <ActiveFilterChips filter={base} onChange={setBase} now={now} />

          {records.length === 0 ? (
            <EmptyState
              title={activeCount > 0 ? 'Nothing matches this filter' : 'No records here yet'}
              body={
                activeCount > 0
                  ? 'Try a wider time period.'
                  : 'Add the first record and it will show up here.'
              }
              action={
                activeCount > 0 ? (
                  <Button variant="secondary" onClick={() => setBase({ ...base, period: { key: 'all' }, type: 'all' })}>
                    Clear filter
                  </Button>
                ) : (
                  <Button onClick={() => openRecordEditor({ collectionId: collection.id })}>Add a record</Button>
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
                showCategory={false}
                now={now}
              />
              {records.length < total && (
                <Button variant="secondary" block className="mt-4" onClick={() => setLimit((l) => l + PAGE)}>
                  Load more · {total - records.length} left
                </Button>
              )}
            </>
          )}
        </div>
      </Screen>

      <BackToTop />

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        value={base}
        onApply={setBase}
        now={now}
      />
    </>
  );
}
