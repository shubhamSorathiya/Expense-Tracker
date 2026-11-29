import { getIcon } from '../../domain/icons';
import type { CatColor } from '../../domain/types';

export function Icon({ name, size = 20, className = '' }: { name: string; size?: number; className?: string }) {
  const def = getIcon(name);
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {def.paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
      {def.circles?.map((c, i) => (
        <circle key={`c${i}`} cx={c.cx} cy={c.cy} r={c.r} />
      ))}
    </svg>
  );
}

/** Rounded tile holding a collection's icon, tinted with that collection's hue. */
export function CategoryBadge({
  icon,
  color,
  size = 44,
  className = '',
}: {
  icon: string;
  color: CatColor;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[14px] ${className}`}
      style={{
        width: size,
        height: size,
        color: `var(--${color})`,
        background: `color-mix(in srgb, var(--${color}) 15%, transparent)`,
      }}
    >
      <Icon name={icon} size={Math.round(size * 0.48)} />
    </span>
  );
}
