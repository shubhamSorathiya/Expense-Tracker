import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Screen } from '../../components/layout/Screen';
import { BackToTop } from '../../components/layout/BackToTop';
import { Button, Card, SegmentedControl } from '../../components/ui/primitives';
import { EmptyState } from '../../components/ui/EmptyState';
import { CategoryBadge } from '../../components/ui/Icon';
import { OverviewCard } from '../../components/money/OverviewCard';
import { fitMoney } from '../../components/money/Amount';
import { FilterButton } from '../../components/filters/FilterButton';
import { FilterSheet } from '../../components/filters/FilterSheet';
import { IconFolder, IconPencil, IconPlus } from '../../components/ui/icons-ui';
import { listCollectionsWithStats, totals as computeTotals } from '../../data/repo';
import { periodLabel } from '../../domain/period';
import { countActiveFilters, type CollectionKind, type CollectionWithStats } from '../../domain/types';
import { formatMoney } from '../../domain/money';
import { useDb, useNow, useQuery } from '../../store/db';
import { useFilters, useSheets } from '../../store/ui';

type Tab = 'all' | CollectionKind;
const PAGE = 8;

export function CollectionsScreen() {
  const now = useNow();
  const currency = useDb((s) => s.currency);
  const filter = useFilters((s) => s.home);
  const setFilter = useFilters((s) => s.setHome);
  const openCollectionEditor = useSheets((s) => s.openCollectionEditor);

  const [tab, setTab] = useState<Tab>('all');
  const [limit, setLimit] = useState(PAGE);
  const [filterOpen, setFilterOpen] = useState(false);

  const all = useQuery(
    (e) => listCollectionsWithStats(e, { ...filter, type: 'all' }, undefined, now),
    [filter, now],
    [],
  );
  const totals = useQuery((e) => computeTotals(e, filter, now), [filter, now], {
    cashIn: 0,
    cashOut: 0,
    net: 0,
    count: 0,
  });

  const shown = useMemo(() => (tab === 'all' ? all : all.filter((c) => c.kind === tab)), [all, tab]);
  const visible = shown.slice(0, limit);
  const activeCount = countActiveFilters(filter);

  return (
    <>
      <Screen>
        <header className="flex items-end justify-between gap-3 py-4">
          <div className="min-w-0">
            <h1 className="text-[27px] font-bold leading-tight tracking-[-0.025em]">Collections</h1>
            <p className="mt-0.5 truncate text-[13px] text-ink-2">{periodLabel(filter.period, now)}</p>
          </div>
          <FilterButton count={activeCount} onClick={() => setFilterOpen(true)} label="Filter collections" />
        </header>

        <OverviewCard
          totals={totals}
          currency={currency}
          periodLabel={periodLabel(filter.period, now)}
          filtered={activeCount > 0}
        />

        <SegmentedControl
          label="Collection kind"
          value={tab}
          onChange={(t) => {
            setTab(t);
            setLimit(PAGE);
          }}
          options={[
            { value: 'all', label: 'All' },
            { value: 'prebuilt', label: 'Built-in' },
            { value: 'owned', label: 'My own' },
          ]}
          className="mt-5"
        />

        {visible.length === 0 ? (
          <EmptyState
            icon={<IconFolder size={48} />}
            title={tab === 'owned' ? 'No collections of your own yet' : 'No collections'}
            body="Collections group your records so the breakdown means something."
            action={<Button onClick={() => openCollectionEditor()}>New collection</Button>}
          />
        ) : (
          <>
            <ul className="mt-4 grid grid-cols-2 gap-3">
              {visible.map((c) => (
                <li key={c.id}>
                  <CollectionCard collection={c} currency={currency} />
                </li>
              ))}
            </ul>

            {visible.length < shown.length && (
              <Button variant="secondary" block className="mt-4" onClick={() => setLimit((l) => l + PAGE)}>
                Load more · {shown.length - visible.length} left
              </Button>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => openCollectionEditor()}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-card border border-dashed border-line-strong py-4 text-[14px] font-semibold text-ink-2 transition hover:text-ink"
        >
          <IconPlus size={17} />
          New collection
        </button>
      </Screen>

      <BackToTop />

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        value={filter}
        onApply={setFilter}
        showType={false}
        showSort={false}
        now={now}
      />
    </>
  );
}

function CollectionCard({
  collection,
  currency,
}: {
  collection: CollectionWithStats;
  currency: ReturnType<typeof useDb.getState>['currency'];
}) {
  const openCollectionEditor = useSheets((s) => s.openCollectionEditor);
  const net = collection.net;
  const colour = net > 0 ? 'var(--cash-in)' : net < 0 ? 'var(--cash-out)' : 'var(--ink-2)';

  return (
    <Card className="relative h-full">
      <Link to={`/collections/${collection.id}`} className="flex h-full flex-col p-3.5">
        <CategoryBadge icon={collection.icon} color={collection.color} size={40} />

        <div className="mt-3 min-w-0 flex-1">
          <div className="truncate text-[14.5px] font-bold leading-tight">{collection.name}</div>
          <div className="mt-1 text-[12px] text-ink-2">
            {collection.recordCount} record{collection.recordCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="mt-3">
          <div className="text-[11.5px] text-ink-3">Net</div>
          <div
            className="tnum truncate text-[15px] font-bold"
            style={{ color: colour }}
            title={formatMoney(net, currency)}
          >
            {fitMoney(net, currency, 12)}
          </div>
        </div>
      </Link>

      <button
        type="button"
        aria-label={`Edit ${collection.name}`}
        onClick={() => openCollectionEditor(collection)}
        className="absolute right-2.5 top-2.5 grid size-8 place-items-center rounded-full text-ink-3 transition hover:bg-surface-2 hover:text-ink"
      >
        <IconPencil size={15} />
      </button>
    </Card>
  );
}
