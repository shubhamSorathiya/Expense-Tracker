import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IconArrowUp } from '../ui/icons-ui';

/**
 * Appears only when the reader is already heading back up, and gets out of the
 * way once they stop. A pill that simply sits there for the whole scroll ends
 * up parked on top of whatever you were trying to read.
 */
export function BackToTop({ threshold = 500, idleMs = 2200 }: { threshold?: number; idleMs?: number }) {
  const [show, setShow] = useState(false);
  const lastY = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    lastY.current = window.scrollY;

    const hideLater = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setShow(false), idleMs);
    };

    const onScroll = () => {
      const y = window.scrollY;
      const goingUp = y < lastY.current - 4;
      lastY.current = y;

      if (y <= threshold) {
        setShow(false);
        return;
      }
      if (goingUp) {
        setShow(true);
        hideLater();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [threshold, idleMs]);

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 480, damping: 34 }}
          onClick={() => {
            setShow(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="fixed bottom-[104px] left-5 z-20 flex items-center gap-1.5 rounded-full border border-line px-4 py-2.5 text-[13px] font-semibold"
          style={{
            background: 'color-mix(in srgb, var(--surface) 92%, transparent)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <IconArrowUp size={15} />
          Top
        </motion.button>
      )}
    </AnimatePresence>
  );
}
