import type { ReactNode } from 'react';
import { motion } from 'motion/react';

/** Page frame: phone-width column, room for the floating nav, soft page-in. */
export function Screen({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 0.8, 0.3, 1] }}
      className={`mx-auto w-full max-w-[520px] px-4 pb-[132px] pt-safe ${className}`}
    >
      {children}
    </motion.main>
  );
}
