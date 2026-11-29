import { describe, expect, it } from 'vitest';
import {
  INR,
  MAX_MINOR,
  currencyByCode,
  formatCompact,
  formatMoney,
  formatSigned,
  parseAmount,
  sanitizeAmountInput,
} from './money';

describe('parseAmount', () => {
  it('parses whole rupees into paise', () => {
    expect(parseAmount('30')).toBe(3000);
    expect(parseAmount('1')).toBe(100);
    expect(parseAmount('0')).toBe(0);
  });

  it('parses decimals and pads short fractions', () => {
    expect(parseAmount('30.5')).toBe(3050);
    expect(parseAmount('30.55')).toBe(3055);
    expect(parseAmount('.5')).toBe(50);
  });

  it('truncates beyond the minor unit rather than rounding up a balance', () => {
    expect(parseAmount('30.999')).toBe(3099);
  });

  it('tolerates grouping separators and a leading plus', () => {
    expect(parseAmount('1,234.56')).toBe(123456);
    expect(parseAmount('+12')).toBe(1200);
  });

  it('rejects junk', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('.')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('1.2.3')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
  });

  it('rejects amounts past the ceiling', () => {
    expect(parseAmount('99999999.99')).toBe(MAX_MINOR);
    expect(parseAmount('100000000')).toBeNull();
  });

  it('honours zero-decimal currencies', () => {
    const jpy = currencyByCode('JPY');
    expect(parseAmount('500', jpy)).toBe(500);
    expect(parseAmount('500.75', jpy)).toBe(500);
  });
});

describe('float safety', () => {
  it('sums classic float-error amounts exactly', () => {
    // 0.1 + 0.2 !== 0.3 in floating point; in minor units it is exact.
    const total = parseAmount('0.1')! + parseAmount('0.2')!;
    expect(total).toBe(parseAmount('0.30'));
    expect(formatMoney(total)).toBe('₹0.30');
  });

  it('keeps a long ledger exact', () => {
    let sum = 0;
    for (let i = 0; i < 10_000; i += 1) sum += parseAmount('0.07')!;
    expect(sum).toBe(70_000);
    expect(formatMoney(sum)).toBe('₹700.00');
  });
});

describe('formatting', () => {
  it('formats with the Indian grouping used by the reference app', () => {
    expect(formatMoney(240400)).toBe('₹2,404.00');
    expect(formatMoney(3740000)).toBe('₹37,400.00');
    expect(formatMoney(100000000)).toBe('₹10,00,000.00');
  });

  it('uses a typographic minus for negatives', () => {
    expect(formatMoney(-240400)).toBe('−₹2,404.00');
  });

  it('signs ledger rows by direction, not by stored sign', () => {
    expect(formatSigned(3000, 'out')).toBe('−₹30.00');
    expect(formatSigned(3000, 'in')).toBe('+₹30.00');
  });

  it('compacts large tile values with Indian scale words', () => {
    expect(formatCompact(3740000)).toBe('₹37.4K');
    expect(formatCompact(100000000)).toBe('₹10L');
    expect(formatCompact(24040)).toBe('₹240.40');
  });

  it('compacts with western scale for non-INR locales', () => {
    expect(formatCompact(100000000, currencyByCode('USD'))).toBe('$1M');
  });
});

describe('sanitizeAmountInput', () => {
  it('strips anything that is not part of a number', () => {
    expect(sanitizeAmountInput('₹30abc')).toBe('30');
  });

  it('keeps only the first decimal point', () => {
    expect(sanitizeAmountInput('1.2.3')).toBe('1.23');
  });

  it('caps the fraction at the minor unit', () => {
    expect(sanitizeAmountInput('1.239')).toBe('1.23');
  });

  it('caps the whole part at eight digits, matching the field counter', () => {
    expect(sanitizeAmountInput('1234567890')).toBe('12345678');
  });

  it('drops leading zeros but keeps a lone zero', () => {
    expect(sanitizeAmountInput('007')).toBe('7');
    expect(sanitizeAmountInput('0')).toBe('0');
  });

  it('forbids decimals in zero-decimal currencies', () => {
    expect(sanitizeAmountInput('500.75', currencyByCode('JPY'))).toBe('500');
  });
});

describe('currency config', () => {
  it('falls back to INR for unknown codes', () => {
    expect(currencyByCode('ZZZ')).toBe(INR);
  });
});
