import { AnimatePresence, motion } from 'motion/react';
import { useToasts } from '../../store/ui';
import { IconCheck, IconWarning } from './icons-ui';

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);

  return (
    <div
      /* Anchored to the top: the bottom of the screen already belongs to the
         nav, the FAB and every sheet footer, so a bottom toast lands on top of
         one of them sooner or later. */
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] mx-auto flex w-full max-w-[520px] flex-col items-center gap-2 px-4 pt-safe"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const tone =
            t.tone === 'error' ? 'var(--cash-out)' : t.tone === 'success' ? 'var(--cash-in)' : 'var(--ink-2)';
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 480, damping: 36 }}
              /* Only a toast with a button needs to catch taps. A plain
                 confirmation must stay click-through, or it blocks whatever it
                 is floating over for its whole lifetime. */
              className={`mt-3 flex w-full items-center gap-3 rounded-full border border-line bg-surface py-2.5 pl-3.5 pr-2.5 ${
                t.action ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              style={{ boxShadow: 'var(--shadow-float)' }}
            >
              <span
                className="grid size-6 shrink-0 place-items-center rounded-full"
                style={{ background: `color-mix(in srgb, ${tone} 16%, transparent)`, color: tone }}
              >
                {t.tone === 'error' ? <IconWarning size={14} /> : <IconCheck size={13} />}
              </span>
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{t.message}</span>
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action!.run();
                    dismiss(t.id);
                  }}
                  className="shrink-0 rounded-full bg-surface-2 px-3.5 py-1.5 text-[13px] font-semibold hover:bg-surface-3"
                >
                  {t.action.label}
                </button>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
