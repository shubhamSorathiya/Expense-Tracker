import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BottomNav } from './components/layout/BottomNav';
import { Toaster } from './components/ui/Toaster';
import { Spinner } from './components/ui/primitives';
import { Icon } from './components/ui/Icon';
import { HomeScreen } from './features/home/HomeScreen';
import { AnalysisScreen } from './features/analysis/AnalysisScreen';
import { CollectionsScreen } from './features/collections/CollectionsScreen';
import { CollectionDetailScreen } from './features/collections/CollectionDetailScreen';
import { CollectionEditorSheet } from './features/collections/CollectionEditorSheet';
import { AddEntrySheet } from './features/records/AddEntrySheet';
import { RecordEditorSheet } from './features/records/RecordEditorSheet';
import { RecordDetailsSheet } from './features/records/RecordDetailsSheet';
import { DeleteRecordDialog } from './features/records/useDeleteRecord';
import { SettingsSheet } from './features/settings/SettingsSheet';
import { SyncSheet } from './features/sync/SyncSheet';
import { Onboarding } from './features/onboarding/Onboarding';
import { useDb } from './store/db';
import { useSheets } from './store/ui';
import { startSync } from './store/sync';

export default function App() {
  const status = useDb((s) => s.status);
  const syncOpen = useSheets((s) => s.syncOpen);
  const closeSync = useSheets((s) => s.closeSync);
  const error = useDb((s) => s.error);
  const onboarded = useDb((s) => s.onboarded);
  const init = useDb((s) => s.init);

  useEffect(() => {
    void init();
  }, [init]);

  // Ask the browser not to evict the database on its own. This does not
  // survive the user deliberately clearing site data — only the Sheet backup
  // does — but it stops the silent eviction that happens under storage
  // pressure, which is the failure nobody sees coming.
  useEffect(() => {
    if (navigator.storage?.persist) void navigator.storage.persist().catch(() => {});
  }, []);

  useEffect(() => {
    if (status !== 'ready') return;
    return startSync();
  }, [status]);

  if (status === 'error') {
    return (
      <main className="mx-auto grid min-h-dvh max-w-[420px] place-items-center px-6 text-center">
        <div>
          <h1 className="text-[20px] font-bold">Could not open the database</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{error}</p>
          <p className="mt-4 text-[12.5px] text-ink-3">
            Private browsing can block local storage. Try a normal window.
          </p>
        </div>
      </main>
    );
  }

  if (status !== 'ready') {
    return (
      <main className="grid min-h-dvh place-items-center">
        <div className="flex flex-col items-center gap-5 text-ink-3">
          <span style={{ color: 'var(--cash-in)' }}>
            <Icon name="wallet" size={38} />
          </span>
          <Spinner />
        </div>
      </main>
    );
  }

  if (!onboarded) return <Onboarding />;

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomeScreen />} />
        <Route path="/analysis" element={<AnalysisScreen />} />
        <Route path="/collections" element={<CollectionsScreen />} />
        <Route path="/collections/:id" element={<CollectionDetailScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <BottomNav />

      <AddEntrySheet />
      <RecordEditorSheet />
      <RecordDetailsSheet />
      <CollectionEditorSheet />
      <SettingsSheet />
      <SyncSheet open={syncOpen} onClose={closeSync} />
      <DeleteRecordDialog />
      <Toaster />
    </HashRouter>
  );
}
