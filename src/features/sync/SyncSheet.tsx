import { useEffect, useMemo, useState } from 'react';
import SCRIPT_SOURCE from '../../../google-apps-script/Code.gs?raw';
import { Sheet, Dialog } from '../../components/ui/Sheet';
import { Button, Field, Spinner } from '../../components/ui/primitives';
import {
  IconCheck,
  IconChevronDown,
  IconClose,
  IconDownload,
  IconWarning,
} from '../../components/ui/icons-ui';
import { isUsableEndpoint, looksLikeAppsScriptUrl } from '../../sync/protocol';
import { pendingCount } from '../../sync/engine';
import { useQuery } from '../../store/db';
import { useSync } from '../../store/sync';
import { toast } from '../../store/ui';
import { formatDate, formatTime } from '../../lib/dates';

function newSecret(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function SyncSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const status = useSync((s) => s.status);
  const savedEndpoint = useSync((s) => s.endpoint);
  const savedSecret = useSync((s) => s.secret);
  const lastSyncAt = useSync((s) => s.lastSyncAt);
  const lastError = useSync((s) => s.lastError);
  const connect = useSync((s) => s.connect);
  const disconnect = useSync((s) => s.disconnect);
  const syncNow = useSync((s) => s.syncNow);
  const pullEverything = useSync((s) => s.pullEverything);

  const connected = status !== 'off' && Boolean(savedEndpoint);
  const pending = useQuery((e) => pendingCount(e), [], 0);

  const [endpoint, setEndpoint] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEndpoint(savedEndpoint);
    setSecret(savedSecret || newSecret());
    setError(null);
    setBusy(false);
  }, [open, savedEndpoint, savedSecret]);

  const script = useMemo(
    () => SCRIPT_SOURCE.replace("var SECRET = 'change-me';", `var SECRET = '${secret}';`),
    [secret],
  );

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copied`);
    } catch {
      toast('Could not copy — select and copy it by hand.', 'error');
    }
  };

  const submit = async () => {
    const url = endpoint.trim();
    if (!isUsableEndpoint(url)) {
      setError('That does not look like a web address. It should start with https://');
      return;
    }
    if (secret.trim().length < 8) {
      setError('Use a secret of at least 8 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await connect(url, secret.trim());
      toast('Connected — your Sheet is now the backup');
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title="Google Sheets backup"
        subtitle={
          connected
            ? 'Your records are mirrored to your Sheet.'
            : 'Keep a copy of every record in a Sheet you own.'
        }
        maxHeight="94dvh"
      >
        <div className="space-y-6 pb-5">
          {connected ? (
            <ConnectedPanel
              status={status}
              pending={pending}
              lastSyncAt={lastSyncAt}
              lastError={lastError}
              endpoint={savedEndpoint}
              onSync={() => void syncNow()}
              onResync={() => void pullEverything()}
              onDisconnect={() => setConfirmDisconnect(true)}
            />
          ) : (
            <>
              <Callout>
                Nothing leaves your phone except to the Sheet in your own Google account. There is
                no server in between and no account to create here.
              </Callout>

              <Step n={1} title="Make a Google Sheet">
                Open <Mono>sheets.new</Mono> and give it a name, for example “Paisa Track data”.
                Leave it empty — the script builds its own tabs.
              </Step>

              <Step n={2} title="Add the script">
                In that Sheet choose <Mono>Extensions → Apps Script</Mono>. Delete whatever is in
                the editor, paste this in, and save.
                <Button
                  variant="secondary"
                  block
                  className="mt-3"
                  onClick={() => void copy(script, 'Script')}
                >
                  <IconDownload size={16} />
                  Copy the script
                </Button>
                <p className="mt-2 text-[11.5px] text-ink-3">
                  Your secret is already filled in for you, so you never have to type it twice.
                </p>
              </Step>

              <Step n={3} title="Deploy it">
                Press <Mono>Deploy → New deployment</Mono>, choose <Mono>Web app</Mono>, then set:
                <ul className="mt-2 space-y-1.5">
                  <li className="flex gap-2 text-[13px]">
                    <IconCheck size={14} className="mt-0.5 shrink-0" />
                    <span>
                      Execute as: <strong>Me</strong>
                    </span>
                  </li>
                  <li className="flex gap-2 text-[13px]">
                    <IconCheck size={14} className="mt-0.5 shrink-0" />
                    <span>
                      Who has access: <strong>Anyone</strong>
                    </span>
                  </li>
                </ul>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink-3">
                  Google will ask you to authorise it once, and will warn that the app is
                  unverified — that is because you wrote it. Choose Advanced, then “Go to … (unsafe)”.
                  “Anyone” means anyone <em>holding the link</em>; the secret is what actually keeps
                  others out, so don’t post the URL anywhere.
                </p>
              </Step>

              <Step n={4} title="Paste the web app URL here">
                <div className="mt-3 space-y-3">
                  <Field
                    label="Web app URL"
                    placeholder="https://script.google.com/macros/s/…/exec"
                    value={endpoint}
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    error={error}
                    hint={
                      endpoint.trim() && !looksLikeAppsScriptUrl(endpoint)
                        ? 'Expected it to end in /exec — check you copied the Web app URL.'
                        : undefined
                    }
                    onChange={(e) => {
                      setEndpoint(e.target.value);
                      setError(null);
                    }}
                  />
                  <div>
                    <Field
                      label="Secret"
                      value={secret}
                      autoComplete="off"
                      spellCheck={false}
                      inputClassName="tnum"
                      hint="Must match the SECRET line in the script you pasted."
                      onChange={(e) => setSecret(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setSecret(newSecret())}
                      className="-mt-1 text-[12.5px] font-semibold text-ink-3 underline underline-offset-2"
                    >
                      Generate a new one
                    </button>
                  </div>
                </div>
              </Step>

              <Button size="lg" block disabled={busy} onClick={() => void submit()}>
                {busy ? <Spinner size={18} /> : 'Test and connect'}
              </Button>

              <p className="text-center text-[12px] leading-relaxed text-ink-3">
                Connecting uploads everything already on this device, then pulls anything already in
                the Sheet.
              </p>
            </>
          )}
        </div>
      </Sheet>

      <Dialog
        open={confirmDisconnect}
        onClose={() => setConfirmDisconnect(false)}
        icon={
          <span
            className="grid size-12 place-items-center rounded-full"
            style={{ background: 'var(--cash-out-bg)', color: 'var(--cash-out)' }}
          >
            <IconWarning size={24} />
          </span>
        }
        title="Disconnect the Sheet?"
        description="Your records stay on this device and in the Sheet — they just stop syncing. You can reconnect with the same URL later."
      >
        <Button variant="secondary" block onClick={() => setConfirmDisconnect(false)}>
          Cancel
        </Button>
        <Button
          variant="danger"
          block
          onClick={() => {
            disconnect();
            setConfirmDisconnect(false);
            toast('Sheet disconnected');
          }}
        >
          Disconnect
        </Button>
      </Dialog>
    </>
  );
}

function ConnectedPanel({
  status,
  pending,
  lastSyncAt,
  lastError,
  endpoint,
  onSync,
  onResync,
  onDisconnect,
}: {
  status: string;
  pending: number;
  lastSyncAt: number | null;
  lastError: string | null;
  endpoint: string;
  onSync: () => void;
  onResync: () => void;
  onDisconnect: () => void;
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const tone =
    status === 'error' ? 'var(--cash-out)' : status === 'idle' ? 'var(--cash-in)' : 'var(--ink-2)';
  const label =
    status === 'syncing'
      ? 'Syncing…'
      : status === 'offline'
        ? 'Offline — changes are queued'
        : status === 'error'
          ? 'Last sync failed'
          : pending > 0
            ? `${pending} change${pending === 1 ? '' : 's'} waiting`
            : 'Everything is backed up';

  return (
    <>
      <div className="rounded-[20px] bg-surface-2 p-5 text-center">
        <div className="flex items-center justify-center gap-2">
          <span className="size-2 rounded-full" style={{ background: tone }} />
          <span className="text-[15px] font-bold">{label}</span>
        </div>
        {lastSyncAt && (
          <p className="mt-1.5 text-[12.5px] text-ink-2">
            Last synced {formatDate(lastSyncAt)} at {formatTime(lastSyncAt)}
          </p>
        )}
        {lastError && status === 'error' && (
          <p className="mt-2 text-[12.5px] leading-relaxed" style={{ color: 'var(--cash-out)' }}>
            {lastError}
          </p>
        )}
      </div>

      <Button block onClick={onSync} disabled={status === 'syncing'}>
        {status === 'syncing' ? <Spinner size={18} /> : 'Sync now'}
      </Button>

      <Callout>
        If you ever clear your browser data or move to a new phone, install the app again, open this
        screen, and paste the same URL and secret. Everything comes back.
      </Callout>

      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          className="flex w-full items-center justify-between py-2 text-[13px] font-semibold text-ink-2"
        >
          Advanced
          <IconChevronDown
            size={16}
            style={{ transform: showAdvanced ? 'rotate(180deg)' : undefined, transition: 'transform 160ms' }}
          />
        </button>

        {showAdvanced && (
          <div className="space-y-3 pt-1">
            <div className="rounded-[14px] bg-surface-2 p-3">
              <div className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-ink-3">
                Connected to
              </div>
              <div className="mt-1 break-all text-[12px] text-ink-2">{endpoint}</div>
            </div>

            <Button variant="secondary" block onClick={onResync}>
              Re-sync everything
            </Button>
            <p className="text-[11.5px] leading-relaxed text-ink-3">
              Re-reads the whole Sheet and re-sends everything here. Safe to run; it merges rather
              than overwrites, keeping whichever copy of each record was edited most recently.
            </p>

            <button
              type="button"
              onClick={onDisconnect}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-line py-3 text-[13.5px] font-semibold"
              style={{ color: 'var(--cash-out)' }}
            >
              <IconClose size={15} />
              Disconnect
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="flex gap-3.5">
      <span className="tnum mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-accent text-[12.5px] font-bold text-accent-ink">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] font-bold">{title}</h3>
        <div className="mt-1 text-[13px] leading-relaxed text-ink-2">{children}</div>
      </div>
    </section>
  );
}

function Callout({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-[14px] bg-surface-2 p-3.5 text-[12.5px] leading-relaxed text-ink-2">
      {children}
    </p>
  );
}

function Mono({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-surface-3 px-1.5 py-0.5 text-[12px] font-semibold">{children}</code>
  );
}
