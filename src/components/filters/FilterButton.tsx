import { IconButton } from '../ui/primitives';
import { IconFilter } from '../ui/icons-ui';

/** Filter trigger with a dot when the view is showing something narrower than everything. */
export function FilterButton({
  count,
  onClick,
  label = 'Filter',
}: {
  count: number;
  onClick: () => void;
  label?: string;
}) {
  return (
    <IconButton
      label={count > 0 ? `${label} — ${count} active` : label}
      onClick={onClick}
      active={count > 0}
      size={40}
    >
      <IconFilter size={18} />
      {count > 0 && (
        <span
          className="absolute -right-0.5 -top-0.5 grid size-[18px] place-items-center rounded-full border-2 text-[10px] font-bold leading-none"
          style={{ background: 'var(--cash-in)', color: '#fff', borderColor: 'var(--page)' }}
        >
          {count}
        </span>
      )}
    </IconButton>
  );
}
