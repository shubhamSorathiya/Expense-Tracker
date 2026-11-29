export type RecordType = 'in' | 'out';
export type CollectionKind = 'prebuilt' | 'owned';

export type CatColor =
  | 'cat-1' | 'cat-2' | 'cat-3' | 'cat-4'
  | 'cat-5' | 'cat-6' | 'cat-7' | 'cat-8';

/**
 * Assignable category hues, in fixed order — a collection keeps its colour for
 * life, so filtering never repaints the ones that survive.
 *
 * `cat-8` (red) exists in the type for forward compatibility but is NOT
 * assignable: it sits too close to the cash-out red to be read as identity
 * rather than status. Seven classes is also the practical ceiling before
 * adjacent hues blur, so an eighth collection folds into “Other” in charts.
 */
export const CAT_COLORS: CatColor[] = [
  'cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-5', 'cat-6', 'cat-7',
];

export interface Collection {
  id: string;
  name: string;
  icon: string;
  color: CatColor;
  kind: CollectionKind;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface CollectionWithStats extends Collection {
  recordCount: number;
  cashIn: number;
  cashOut: number;
  net: number;
}

export interface TxRecord {
  id: string;
  collectionId: string;
  type: RecordType;
  /** Always a positive integer in the currency's minor unit (paise). */
  amountMinor: number;
  description: string;
  occurredAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface TxRecordView extends TxRecord {
  collectionName: string;
  collectionIcon: string;
  collectionColor: CatColor;
}

export interface Totals {
  cashIn: number;
  cashOut: number;
  net: number;
  count: number;
}

export interface CategorySlice {
  collectionId: string;
  name: string;
  color: CatColor;
  icon: string;
  amount: number;
  share: number;
}

// ----- filtering -------------------------------------------------------------

export type SortOrder = 'newest' | 'oldest';
export type TypeFilter = 'all' | 'in' | 'out';
export type PeriodKey = 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface Period {
  key: PeriodKey;
  /** Inclusive start, epoch ms. Only meaningful when key === 'custom'. */
  from?: number;
  /** Inclusive end-of-day, epoch ms. Only meaningful when key === 'custom'. */
  to?: number;
  /** How many whole periods back from the current one. 0 = current. */
  offset?: number;
}

export interface RecordFilter {
  sort: SortOrder;
  type: TypeFilter;
  period: Period;
  collectionId?: string | null;
}

export const DEFAULT_FILTER: RecordFilter = {
  sort: 'newest',
  type: 'all',
  period: { key: 'all' },
  collectionId: null,
};

export function isFilterActive(f: RecordFilter): boolean {
  return f.sort !== 'newest' || f.type !== 'all' || f.period.key !== 'all';
}

export function countActiveFilters(f: RecordFilter): number {
  let n = 0;
  if (f.sort !== 'newest') n += 1;
  if (f.type !== 'all') n += 1;
  if (f.period.key !== 'all') n += 1;
  return n;
}
