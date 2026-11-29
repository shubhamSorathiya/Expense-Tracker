import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { IconButton } from './primitives';
import { IconClose } from './icons-ui';

function useDismissable(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);

    // Lock the page behind the sheet without the iOS scroll-to-top jump.
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);
}

function Scrim({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 z-40 bg-overlay backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      aria-hidden="true"
    />
  );
}

/**
 * Bottom sheet. Drag the grabber (or anywhere in the header) downward to
 * dismiss — the same gesture the reference app uses, and the one a thumb
 * expects on a phone.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  dismissible = true,
  maxHeight = '88dvh',
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  dismissible?: boolean;
  maxHeight?: string;
}) {
  useDismissable(open, onClose);
  const reduce = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <Scrim onClose={dismissible ? onClose : () => {}} />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : 'Sheet'}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[520px] flex-col rounded-t-[28px] border-t border-line bg-surface pb-safe"
            style={{ maxHeight, boxShadow: 'var(--shadow-sheet)' }}
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 40, mass: 0.9 }}
            drag={dismissible && !reduce ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 650) onClose();
            }}
          >
            <div className="shrink-0 cursor-grab pt-3 active:cursor-grabbing">
              <div className="mx-auto h-1 w-10 rounded-full bg-line-strong" />
            </div>

            {(title || dismissible) && (
              <header className="flex shrink-0 items-start gap-3 px-5 pb-3 pt-4">
                <div className="min-w-0 flex-1">
                  {title && <h2 className="text-[21px] font-bold tracking-[-0.015em]">{title}</h2>}
                  {subtitle && <p className="mt-1 text-[13px] text-ink-2">{subtitle}</p>}
                </div>
                {dismissible && (
                  <IconButton label="Close" size={34} onClick={onClose}>
                    <IconClose size={17} />
                  </IconButton>
                )}
              </header>
            )}

            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2">{children}</div>

            {footer && <div className="shrink-0 border-t border-line px-5 pb-3 pt-3">{footer}</div>}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Centred modal, for decisions that must be answered rather than swiped away. */
export function Dialog({
  open,
  onClose,
  icon,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  useDismissable(open, onClose);
  const reduce = useReducedMotion();

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <Scrim onClose={onClose} />
          <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center p-6">
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-label={title}
              className="pointer-events-auto w-full max-w-[360px] rounded-[26px] border border-line bg-surface p-6 text-center"
              style={{ boxShadow: 'var(--shadow-float)' }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
            >
              {icon && <div className="mb-4 flex justify-center">{icon}</div>}
              <h2 className="text-[19px] font-bold tracking-[-0.01em]">{title}</h2>
              {description && <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{description}</p>}
              <div className="mt-6 flex gap-3">{children}</div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
