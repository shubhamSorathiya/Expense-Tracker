import { useState } from 'react';
import { motion } from 'motion/react';
import { IconCloudOff, IconClose, IconChevronRight } from '../../components/ui/icons-ui';
import { useSync } from '../../store/sync';
import { useSheets } from '../../store/ui';

const DISMISSED_KEY = 'paisa.backupNudgeDismissed';

/**
 * Shown once there is something worth losing and no backup set up.
 *
 * Deliberately not a modal and not repeated: it states the risk plainly,
 * offers the fix in one tap, and goes away for good when dismissed.
 */
export function BackupNudge({ recordCount }: { recordCount: number }) {
  const status = useSync((s) => s.status);
  const openSync = useSheets((s) => s.openSync);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (status !== 'off' || dismissed || recordCount < 5) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      /* private mode — it simply reappears next launch */
    }
    setDismissed(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-4 flex items-center gap-3 rounded-[18px] border border-line bg-surface p-3.5"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <span
        className="grid size-10 shrink-0 place-items-center rounded-[13px]"
        style={{ background: 'var(--cash-out-bg)', color: 'var(--cash-out)' }}
      >
        <IconCloudOff size={19} />
      </span>

      <button type="button" onClick={openSync} className="min-w-0 flex-1 text-left">
        <span className="block text-[14px] font-semibold">No backup yet</span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-ink-2">
          These {recordCount} records exist only in this browser. Clearing its data would erase them.
        </span>
      </button>

      <IconChevronRight size={16} className="shrink-0 text-ink-3" />
      <button
        type="button"
        aria-label="Dismiss"
        onClick={dismiss}
        className="grid size-7 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-surface-2"
      >
        <IconClose size={14} />
      </button>
    </motion.div>
  );
}
