import type { ReactNode } from 'react';
import { IconGhost } from './icons-ui';

export function EmptyState({
  title,
  body,
  action,
  icon,
  compact = false,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  icon?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? 'py-10' : 'py-16'}`}>
      <span className="mb-4 text-ink-3">{icon ?? <IconGhost size={compact ? 44 : 56} />}</span>
      <h3 className="text-[16px] font-semibold">{title}</h3>
      {body && <p className="mt-1.5 max-w-[30ch] text-[13.5px] leading-relaxed text-ink-2">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
