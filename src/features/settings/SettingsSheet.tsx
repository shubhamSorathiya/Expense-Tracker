import { useRef, useState } from 'react';
import { Sheet, Dialog } from '../../components/ui/Sheet';
import { Button, Divider, Field, SegmentedControl } from '../../components/ui/primitives';
import {
  IconCamera,
  IconDownload,
  IconMonitor,
  IconMoon,
  IconSparkle,
  IconSun,
  IconTrash,
  IconUpload,
  IconWarning,
  IconCloud,
} from '../../components/ui/icons-ui';
import { CURRENCIES } from '../../domain/money';
import { loadDemoData } from '../../domain/demo';
import { exportDatabase, importDatabase, useDb, useMutate } from '../../store/db';
import { toast, useSheets, useTheme, type ThemePref } from '../../store/ui';
import { useSync } from '../../store/sync';

export function SettingsSheet() {
  const open = useSheets((s) => s.settingsOpen);
  const close = useSheets((s) => s.closeSettings);

  const profile = useDb((s) => s.profile);
  const setProfile = useDb((s) => s.setProfile);
  const currency = useDb((s) => s.currency);
  const setCurrency = useDb((s) => s.setCurrency);
  const resetAll = useDb((s) => s.resetAll);
  const mutate = useMutate();

  const pref = useTheme((s) => s.pref);
  const setPref = useTheme((s) => s.setPref);

  const fileInput = useRef<HTMLInputElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const openSyncSheet = useSheets((s) => s.openSync);
  const syncStatus = useSync((s) => s.status);
  const lastSyncAt = useSync((s) => s.lastSyncAt);

  const onPickBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      setBusy(true);
      const bytes = new Uint8Array(await file.arrayBuffer());
      await importDatabase(bytes);
    } catch (error) {
      setBusy(false);
      toast((error as Error).message, 'error');
    }
  };

  const onPickAvatar = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 3_000_000) {
      toast('Pick an image under 3 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setProfile({ avatar: String(reader.result) });
    reader.readAsDataURL(file);
  };

  return (
    <>
      <Sheet open={open} onClose={close} title="Settings" maxHeight="92dvh">
        <div className="space-y-7 pb-6">
          <Section title="Profile">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => avatarInput.current?.click()}
                className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-ink-3"
                aria-label="Change photo"
              >
                {profile.avatar ? (
                  <img src={profile.avatar} alt="" className="size-full object-cover" />
                ) : (
                  <IconCamera size={22} />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <Field
                  label="Your name"
                  value={profile.name}
                  maxLength={24}
                  placeholder="Your name"
                  onChange={(e) => setProfile({ name: e.target.value.slice(0, 24) })}
                />
              </div>
            </div>
            {profile.avatar && (
              <button
                type="button"
                onClick={() => setProfile({ avatar: null })}
                className="mt-1 text-[12.5px] font-semibold text-ink-3 underline underline-offset-2"
              >
                Remove photo
              </button>
            )}
            <input
              ref={avatarInput}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void onPickAvatar(e.target.files?.[0])}
            />
          </Section>

          <Section title="Appearance">
            <SegmentedControl<ThemePref>
              label="Theme"
              value={pref}
              onChange={setPref}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
            <div className="mt-2.5 flex items-center gap-2 text-[12px] text-ink-3">
              {pref === 'system' ? <IconMonitor size={14} /> : pref === 'light' ? <IconSun size={14} /> : <IconMoon size={14} />}
              {pref === 'system' ? 'Follows your device setting.' : `Always ${pref}.`}
            </div>
          </Section>

          <Section title="Currency">
            <div className="grid grid-cols-4 gap-2">
              {CURRENCIES.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setCurrency(c.code)}
                  aria-pressed={c.code === currency.code}
                  className={`flex h-14 flex-col items-center justify-center gap-0.5 rounded-[14px] border text-[12px] font-semibold transition ${
                    c.code === currency.code
                      ? 'border-transparent bg-accent text-accent-ink'
                      : 'border-line bg-surface-2 text-ink-2 hover:text-ink'
                  }`}
                >
                  <span className="text-[15px]">{c.symbol}</span>
                  {c.code}
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-[12px] text-ink-3">
              Changes how amounts are shown. Existing records keep their value.
            </p>
          </Section>

          <Section title="Backup &amp; sync">
            <Row
              icon={<IconCloud size={18} />}
              title="Google Sheets backup"
              body={
                syncStatus === 'off'
                  ? 'Not connected — your data lives only on this device'
                  : syncStatus === 'error'
                    ? 'Connected, but the last sync failed'
                    : syncStatus === 'offline'
                      ? 'Connected — offline, changes are queued'
                      : lastSyncAt
                        ? `Connected — last synced ${new Date(lastSyncAt).toLocaleString()}`
                        : 'Connected'
              }
              tone={syncStatus === 'off' || syncStatus === 'error' ? 'var(--cash-out)' : undefined}
              onClick={() => {
                close();
                openSyncSheet();
              }}
            />
          </Section>

          <Section title="Your data">
            <Row
              icon={<IconDownload size={18} />}
              title="Export backup"
              body="Download the whole ledger as a .sqlite file"
              onClick={() => {
                try {
                  exportDatabase();
                  toast('Backup downloaded');
                } catch (error) {
                  toast((error as Error).message, 'error');
                }
              }}
            />
            <Row
              icon={<IconUpload size={18} />}
              title="Restore from backup"
              body="Replaces everything on this device"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            />
            <Row
              icon={<IconSparkle size={18} />}
              title="Load sample data"
              body="About three months of example records"
              onClick={() => {
                void mutate((e) => loadDemoData(e)).then((n) => {
                  toast(`Added ${n} sample records`);
                  close();
                });
              }}
            />
            <Row
              icon={<IconTrash size={18} />}
              title="Erase everything"
              body="Delete all records, collections and your profile"
              tone="var(--cash-out)"
              onClick={() => setConfirmReset(true)}
            />
            <input
              ref={fileInput}
              type="file"
              accept=".sqlite,.db,application/vnd.sqlite3,application/octet-stream"
              hidden
              onChange={(e) => void onPickBackup(e.target.files?.[0])}
            />
          </Section>

          <Divider />

          <div className="text-center">
            <p className="text-[12.5px] leading-relaxed text-ink-2">
              Paisa Track keeps everything in a SQLite database inside this browser. Nothing is uploaded, there is no
              account, and it works with no connection at all.
            </p>
            <p className="mt-2 text-[11.5px] text-ink-3">
              Clearing your browser data will erase it — export a backup first.
            </p>
          </div>
        </div>
      </Sheet>

      <Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        icon={
          <span
            className="grid size-12 place-items-center rounded-full"
            style={{ background: 'var(--cash-out-bg)', color: 'var(--cash-out)' }}
          >
            <IconWarning size={24} />
          </span>
        }
        title="Erase everything?"
        description="Every record, every collection and your profile will be permanently deleted from this device. This cannot be undone."
      >
        <Button variant="secondary" block onClick={() => setConfirmReset(false)}>
          Cancel
        </Button>
        <Button
          variant="danger"
          block
          onClick={async () => {
            await resetAll();
            setConfirmReset(false);
            close();
            toast('Everything erased', 'success');
          }}
        >
          Erase
        </Button>
      </Dialog>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-[12.5px] font-semibold uppercase tracking-[0.07em] text-ink-3">{title}</h3>
      {children}
    </section>
  );
}

function Row({
  icon,
  title,
  body,
  tone,
  disabled,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  tone?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3.5 rounded-[16px] p-3 text-left transition hover:bg-surface-2 disabled:opacity-40"
    >
      <span
        className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-surface-2"
        style={tone ? { color: tone } : { color: 'var(--ink-2)' }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-semibold" style={tone ? { color: tone } : undefined}>
          {title}
        </span>
        <span className="mt-0.5 block text-[12px] text-ink-2">{body}</span>
      </span>
    </button>
  );
}
