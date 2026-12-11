import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_FILTER, type Period, type RecordFilter } from '../domain/types';

export type ThemePref = 'system' | 'light' | 'dark';

interface ThemeState {
  pref: ThemePref;
  setPref: (pref: ThemePref) => void;
}

function applyTheme(pref: ThemePref): void {
  const dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (meta) meta.setAttribute('content', dark ? '#0a0a0a' : '#f4f4f3');
}

export const useTheme = create<ThemeState>()(
  persist(
    (set) => ({
      pref: 'system',
      setPref: (pref) => {
        applyTheme(pref);
        set({ pref });
      },
    }),
    {
      name: 'paisa.theme.store',
      onRehydrateStorage: () => (state) => {
        applyTheme(state?.pref ?? 'system');
      },
    },
  ),
);

// Follow the OS when the user has not pinned a theme.
if (typeof window !== 'undefined') {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (useTheme.getState().pref === 'system') applyTheme('system');
  });
}

/* -------------------------------------------------------------------------- */

interface FilterState {
  /** Drives the Home list AND the Home overview tiles. */
  home: RecordFilter;
  /** Drives every chart and total on the Analysis screen. */
  analysis: Period;
  /** Drives a single collection's detail screen. */
  collection: RecordFilter;

  setHome: (filter: RecordFilter) => void;
  setAnalysis: (period: Period) => void;
  setCollection: (filter: RecordFilter) => void;
  resetHome: () => void;
  resetCollection: () => void;
}

export const useFilters = create<FilterState>()(
  persist(
    (set) => ({
      home: DEFAULT_FILTER,
      analysis: { key: 'monthly' },
      collection: DEFAULT_FILTER,
      setHome: (home) => set({ home }),
      setAnalysis: (analysis) => set({ analysis }),
      setCollection: (collection) => set({ collection }),
      resetHome: () => set({ home: DEFAULT_FILTER }),
      resetCollection: () => set({ collection: DEFAULT_FILTER }),
    }),
    { name: 'paisa.filters' },
  ),
);

/* -------------------------------------------------------------------------- */

export interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
  action?: { label: string; run: () => void };
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
}

let toastSeq = 0;

export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  push: (toast) => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...toast, id }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), toast.action ? 6000 : 3200);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function toast(message: string, tone: Toast['tone'] = 'success', action?: Toast['action']): void {
  useToasts.getState().push({ message, tone, action });
}

/* -------------------------------------------------------------------------- */

import type { Collection, RecordType, TxRecordView } from '../domain/types';

interface SheetState {
  addEntryOpen: boolean;
  settingsOpen: boolean;
  syncOpen: boolean;
  recordDetails: TxRecordView | null;
  recordEditor: {
    open: boolean;
    record: TxRecordView | null;
    defaults: { collectionId?: string; type?: RecordType };
  };
  collectionEditor: { open: boolean; collection: Collection | null };

  openAddEntry: () => void;
  closeAddEntry: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openSync: () => void;
  closeSync: () => void;
  openRecordDetails: (record: TxRecordView) => void;
  closeRecordDetails: () => void;
  openRecordEditor: (opts?: {
    record?: TxRecordView | null;
    collectionId?: string;
    type?: RecordType;
  }) => void;
  closeRecordEditor: () => void;
  openCollectionEditor: (collection?: Collection | null) => void;
  closeCollectionEditor: () => void;
}

export const useSheets = create<SheetState>((set) => ({
  addEntryOpen: false,
  settingsOpen: false,
  syncOpen: false,
  recordDetails: null,
  recordEditor: { open: false, record: null, defaults: {} },
  collectionEditor: { open: false, collection: null },

  openAddEntry: () => set({ addEntryOpen: true }),
  closeAddEntry: () => set({ addEntryOpen: false }),
  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),
  openSync: () => set({ syncOpen: true }),
  closeSync: () => set({ syncOpen: false }),
  openRecordDetails: (record) => set({ recordDetails: record }),
  closeRecordDetails: () => set({ recordDetails: null }),

  openRecordEditor: (opts = {}) =>
    set({
      addEntryOpen: false,
      recordDetails: null,
      recordEditor: {
        open: true,
        record: opts.record ?? null,
        defaults: { collectionId: opts.collectionId, type: opts.type },
      },
    }),
  closeRecordEditor: () => set({ recordEditor: { open: false, record: null, defaults: {} } }),

  openCollectionEditor: (collection = null) =>
    set({ addEntryOpen: false, collectionEditor: { open: true, collection } }),
  closeCollectionEditor: () => set({ collectionEditor: { open: false, collection: null } }),
}));
