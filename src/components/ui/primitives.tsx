import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { IconCheck } from './icons-ui';

/* ----- Card ---------------------------------------------------------------- */

export function Card({
  children,
  className = '',
  as: As = 'div',
  ...rest
}: { children: ReactNode; className?: string; as?: 'div' | 'section' } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <As
      className={`rounded-card border border-line bg-surface ${className}`}
      style={{ boxShadow: 'var(--shadow-card)' }}
      {...rest}
    >
      {children}
    </As>
  );
}

/* ----- Button -------------------------------------------------------------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:opacity-90 active:opacity-80',
  secondary: 'bg-surface-2 text-ink hover:bg-surface-3 active:bg-surface-3',
  ghost: 'bg-transparent text-ink-2 hover:bg-surface-2 active:bg-surface-2',
  danger: 'text-white hover:opacity-90 active:opacity-80',
};

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-[13px] rounded-full',
  md: 'h-12 px-5 text-[15px] rounded-full',
  lg: 'h-14 px-6 text-base rounded-full',
};

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; block?: boolean }
>(function Button({ variant = 'primary', size = 'md', block, className = '', style, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={`inline-flex items-center justify-center gap-2 font-semibold transition disabled:pointer-events-none disabled:opacity-40 ${VARIANTS[variant]} ${SIZES[size]} ${block ? 'w-full' : ''} ${className}`}
      style={variant === 'danger' ? { background: 'var(--cash-out)', ...style } : style}
      {...rest}
    />
  );
});

export function IconButton({
  label,
  children,
  active,
  className = '',
  size = 40,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean; size?: number }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`relative grid shrink-0 place-items-center rounded-full border transition active:scale-95 ${
        active ? 'border-transparent bg-accent text-accent-ink' : 'border-line bg-surface-2 text-ink-2 hover:text-ink'
      } ${className}`}
      style={{ width: size, height: size }}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ----- Segmented control --------------------------------------------------- */

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * The pill-shaped multi-choice control used throughout: Cash In / Cash Out,
 * the filter rows, and All / Built-in / My own. The selected segment carries a
 * check as well as a fill, so the choice is never signalled by colour alone.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  label,
  className = '',
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  label?: string;
  className?: string;
}) {
  const h = size === 'sm' ? 'h-9' : 'h-12';
  const text = size === 'sm' ? 'text-[12.5px]' : 'text-[13.5px]';
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex w-full overflow-hidden rounded-full border border-line bg-surface-2 ${h} ${className}`}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={`relative flex min-w-0 flex-1 items-center justify-center gap-1 px-1.5 font-semibold transition ${text} ${
              selected ? 'bg-surface-3 text-ink' : 'text-ink-2 hover:text-ink'
            } ${selected ? 'rounded-full' : ''}`}
          >
            {selected && <IconCheck size={size === 'sm' ? 12 : 14} className="shrink-0" />}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ----- Field --------------------------------------------------------------- */

export function Field({
  label,
  hint,
  error,
  counter,
  prefix,
  className = '',
  inputClassName = '',
  ...rest
  // `prefix` is also a (string) HTML attribute, so it has to be shadowed
  // explicitly for the slot to accept a node.
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> & {
  label: string;
  hint?: string;
  error?: string | null;
  counter?: string;
  prefix?: ReactNode;
  inputClassName?: string;
}) {
  const id = rest.id ?? `f_${label.replace(/\W/g, '')}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[12.5px] font-medium text-ink-2">
        {label}
      </label>
      <div
        className="flex items-center gap-2 rounded-field border bg-surface-2 px-3.5 transition focus-within:border-ink-3"
        style={{ borderColor: error ? 'var(--cash-out)' : 'var(--line)', height: 52 }}
      >
        {prefix && <span className="shrink-0 text-ink-2">{prefix}</span>}
        <input
          id={id}
          className={`h-full w-full min-w-0 bg-transparent text-[15px] outline-none placeholder:text-ink-3 ${inputClassName}`}
          {...rest}
        />
      </div>
      <div className="mt-1.5 flex min-h-[16px] items-start justify-between gap-3">
        <span className="text-[11.5px] leading-4" style={{ color: error ? 'var(--cash-out)' : 'var(--ink-3)' }}>
          {error ?? hint ?? ''}
        </span>
        {counter && <span className="tnum shrink-0 text-[11.5px] leading-4 text-ink-3">{counter}</span>}
      </div>
    </div>
  );
}

/* ----- Misc ---------------------------------------------------------------- */

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[19px] font-bold tracking-[-0.01em]">{children}</h2>
      {action}
    </div>
  );
}

export function Divider({ className = '' }: { className?: string }) {
  return <div className={`h-px w-full bg-line ${className}`} />;
}

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <span
      className="inline-block animate-spin rounded-full border-2 border-current border-t-transparent"
      style={{ width: size, height: size }}
      role="status"
      aria-label="Loading"
    />
  );
}
