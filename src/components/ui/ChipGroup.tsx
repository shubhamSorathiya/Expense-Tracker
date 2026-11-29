import { IconCheck } from './icons-ui';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Wrapping choice group. Used where a segmented control would squeeze six
 * labels into a phone width — the period picker, mainly.
 */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  label,
  className = '',
}: {
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex flex-wrap gap-2 ${className}`}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-[13.5px] font-semibold transition active:scale-[0.97] ${
              selected
                ? 'border-transparent bg-accent text-accent-ink'
                : 'border-line bg-surface-2 text-ink-2 hover:text-ink'
            }`}
          >
            {selected && <IconCheck size={13} />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
