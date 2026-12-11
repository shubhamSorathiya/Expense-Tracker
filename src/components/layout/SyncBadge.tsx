import { useQuery } from '../../store/db';
import { useSync } from '../../store/sync';
import { useSheets } from '../../store/ui';
import { pendingCount } from '../../sync/engine';
import { IconCloud, IconCloudCheck, IconCloudOff, IconWarning } from '../ui/icons-ui';
import { Spinner } from '../ui/primitives';

/**
 * Whether the Sheet has everything, at a glance.
 *
 * It stays visible when nothing is connected too — a tracker whose data lives
 * in one browser and nowhere else should say so, rather than looking safe.
 */
export function SyncBadge() {
  const status = useSync((s) => s.status);
  const openSync = useSheets((s) => s.openSync);
  const pending = useQuery((e) => pendingCount(e), [], 0);

  const view = (() => {
    switch (status) {
      case 'off':
        return { icon: <IconCloudOff size={15} />, tone: 'var(--ink-3)', label: 'Backup not set up' };
      case 'syncing':
        return { icon: <Spinner size={13} />, tone: 'var(--ink-2)', label: 'Syncing' };
      case 'offline':
        return { icon: <IconCloudOff size={15} />, tone: 'var(--ink-2)', label: 'Offline — changes queued' };
      case 'error':
        return { icon: <IconWarning size={15} />, tone: 'var(--cash-out)', label: 'Sync failed' };
      default:
        return pending > 0
          ? { icon: <IconCloud size={15} />, tone: 'var(--ink-2)', label: `${pending} waiting to sync` }
          : { icon: <IconCloudCheck size={15} />, tone: 'var(--cash-in)', label: 'Backed up' };
    }
  })();

  return (
    <button
      type="button"
      onClick={openSync}
      aria-label={view.label}
      title={view.label}
      className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface-2 transition active:scale-95"
      style={{ color: view.tone }}
    >
      {view.icon}
    </button>
  );
}
