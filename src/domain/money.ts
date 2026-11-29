/**
 * Money is stored and computed as an integer count of the currency's minor unit
 * (paise for INR). Floating point never touches a balance — 0.1 + 0.2 problems
 * are not acceptable in a ledger.
 */

export const MAX_MINOR = 99_999_999_99; // ₹99,999,999.99

export interface CurrencyConfig {
  code: string;
  symbol: string;
  locale: string;
  minorUnits: number;
}

export const INR: CurrencyConfig = {
  code: 'INR',
  symbol: '₹',
  locale: 'en-IN',
  minorUnits: 2,
};

export const CURRENCIES: CurrencyConfig[] = [
  INR,
  { code: 'USD', symbol: '$', locale: 'en-US', minorUnits: 2 },
  { code: 'EUR', symbol: '€', locale: 'de-DE', minorUnits: 2 },
  { code: 'GBP', symbol: '£', locale: 'en-GB', minorUnits: 2 },
  { code: 'JPY', symbol: '¥', locale: 'ja-JP', minorUnits: 0 },
  { code: 'AED', symbol: 'د.إ', locale: 'ar-AE', minorUnits: 2 },
  { code: 'AUD', symbol: 'A$', locale: 'en-AU', minorUnits: 2 },
  { code: 'CAD', symbol: 'C$', locale: 'en-CA', minorUnits: 2 },
];

export function currencyByCode(code: string): CurrencyConfig {
  return CURRENCIES.find((c) => c.code === code) ?? INR;
}

/**
 * Parse free-typed user input into minor units.
 * Returns null when the text is not a usable amount.
 */
export function parseAmount(input: string, currency: CurrencyConfig = INR): number | null {
  const cleaned = input.replace(/[\s, ]/g, '').replace(/^\+/, '');
  if (cleaned === '' || cleaned === '.') return null;
  if (!/^\d*\.?\d*$/.test(cleaned)) return null;

  const [whole = '', frac = ''] = cleaned.split('.');
  const units = currency.minorUnits;
  const fracPadded = (frac + '0'.repeat(units)).slice(0, units);

  const wholeNum = whole === '' ? 0 : Number(whole);
  if (!Number.isFinite(wholeNum)) return null;

  const minor = wholeNum * 10 ** units + (units > 0 ? Number(fracPadded) : 0);
  if (!Number.isSafeInteger(minor) || minor < 0 || minor > MAX_MINOR) return null;
  return minor;
}

/** "₹2,404.00" */
export function formatMoney(minor: number, currency: CurrencyConfig = INR): string {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const value = abs / 10 ** currency.minorUnits;
  const body = new Intl.NumberFormat(currency.locale, {
    minimumFractionDigits: currency.minorUnits,
    maximumFractionDigits: currency.minorUnits,
  }).format(value);
  return `${negative ? '−' : ''}${currency.symbol}${body}`;
}

/** "+₹30.00" / "−₹30.00" — an explicit sign for ledger rows. */
export function formatSigned(minor: number, type: 'in' | 'out', currency: CurrencyConfig = INR): string {
  const sign = type === 'in' ? '+' : '−';
  return `${sign}${formatMoney(Math.abs(minor), currency)}`;
}

/** "₹37.4K" — for tiles where the full number would be truncated. */
export function formatCompact(minor: number, currency: CurrencyConfig = INR): string {
  const negative = minor < 0;
  const abs = Math.abs(minor) / 10 ** currency.minorUnits;
  const sign = negative ? '−' : '';

  if (abs < 1000) {
    const body = new Intl.NumberFormat(currency.locale, {
      minimumFractionDigits: currency.minorUnits,
      maximumFractionDigits: currency.minorUnits,
    }).format(abs);
    return `${sign}${currency.symbol}${body}`;
  }

  const useIndianScale = currency.locale === 'en-IN';
  const units: Array<[number, string]> = useIndianScale
    ? [[1e7, 'Cr'], [1e5, 'L'], [1e3, 'K']]
    : [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']];

  for (const [size, suffix] of units) {
    if (abs >= size) {
      const scaled = abs / size;
      const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
      const body = scaled.toFixed(digits).replace(/\.?0+$/, '');
      return `${sign}${currency.symbol}${body}${suffix}`;
    }
  }
  return `${sign}${currency.symbol}${abs.toFixed(0)}`;
}

/** Digits-only editing helper for the amount field. */
export function sanitizeAmountInput(raw: string, currency: CurrencyConfig = INR): string {
  let out = raw.replace(/[^\d.]/g, '');
  const firstDot = out.indexOf('.');
  if (firstDot !== -1) {
    out = out.slice(0, firstDot + 1) + out.slice(firstDot + 1).replace(/\./g, '');
  }
  // A currency with no minor unit truncates at the point; it must not splice
  // the fraction onto the whole part (500.75 -> 500, never 50075).
  if (currency.minorUnits === 0) out = out.split('.')[0];

  const [whole = '', frac] = out.split('.');
  const wholeTrimmed = whole.replace(/^0+(?=\d)/, '').slice(0, 8);
  if (frac === undefined) return wholeTrimmed;
  return `${wholeTrimmed}.${frac.slice(0, currency.minorUnits)}`;
}
