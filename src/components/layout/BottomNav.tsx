import { NavLink } from 'react-router-dom';
import { motion } from 'motion/react';
import { IconChart, IconFolder, IconHome, IconPlus } from '../ui/icons-ui';
import { useSheets } from '../../store/ui';

const TABS = [
  { to: '/', label: 'Home', Icon: IconHome, end: true },
  { to: '/analysis', label: 'Analysis', Icon: IconChart, end: false },
  { to: '/collections', label: 'Collections', Icon: IconFolder, end: false },
];

export function BottomNav() {
  const openAddEntry = useSheets((s) => s.openAddEntry);

  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[520px] px-4 pb-safe">
      <div className="pointer-events-auto mb-3 flex items-center gap-2.5">
        <div
          className="flex h-[68px] min-w-0 flex-1 items-center gap-1 rounded-full border border-line p-1.5"
          style={{
            background: 'color-mix(in srgb, var(--surface) 86%, transparent)',
            backdropFilter: 'blur(18px) saturate(1.4)',
            WebkitBackdropFilter: 'blur(18px) saturate(1.4)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          {TABS.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className="relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full py-2"
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-full bg-surface-3"
                      transition={{ type: 'spring', stiffness: 520, damping: 42 }}
                    />
                  )}
                  <span className={`relative z-10 ${isActive ? 'text-ink' : 'text-ink-3'}`}>
                    <Icon size={21} />
                  </span>
                  <span
                    className={`relative z-10 truncate text-[10.5px] font-semibold ${
                      isActive ? 'text-ink' : 'text-ink-3'
                    }`}
                  >
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>

        <button
          type="button"
          onClick={openAddEntry}
          aria-label="Add new entry"
          className="grid size-[68px] shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition active:scale-95"
          style={{ boxShadow: 'var(--shadow-float)' }}
        >
          <IconPlus size={26} />
        </button>
      </div>
    </nav>
  );
}
