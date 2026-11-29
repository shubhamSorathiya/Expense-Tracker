import { formatCompact, formatMoney, type CurrencyConfig } from '../../domain/money';

/**
 * Pick the longest representation that still fits.
 *
 * The reference app renders "₹37,400...." inside its tiles — the string
 * overflows and gets clipped mid-number, which is worse than useless on a
 * money screen. Here anything that would not fit falls back to a compact form
 * that is still exact to three significant figures, with the full value kept
 * in the title for anyone who hovers or uses a screen reader.
 */
export function fitMoney(minor: number, currency: CurrencyConfig, maxChars = 11): string {
  const full = formatMoney(minor, currency);
  return full.length <= maxChars ? full : formatCompact(minor, currency);
}

export function Amount({
  minor,
  currency,
  className = '',
  maxChars,
}: {
  minor: number;
  currency: CurrencyConfig;
  className?: string;
  maxChars?: number;
}) {
  const full = formatMoney(minor, currency);
  const shown = maxChars ? fitMoney(minor, currency, maxChars) : full;
  return (
    <span className={`tnum ${className}`} title={shown === full ? undefined : full}>
      {shown}
    </span>
  );
}
