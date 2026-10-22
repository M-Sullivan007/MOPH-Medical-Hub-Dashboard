import { describe, expect, it } from 'vitest';
import type { InputField } from '../types';
import { formatAmount, formatFractionAsPercent } from './format';
import { parseAmount } from './parse';
import { defaultTexts, isBaseCase, isOutdated, parseAll, totalOf, validValues } from './scenario';

const MAX = 1_000_000;
const spec: [string, string, number, number][] = [
  ['service_flagship', 'C6', 26, 22_500],
  ['service_marketplace', 'C7', 25, 2_500],
  ['rnd_clinical_trial', 'C8', 40, 4_250],
  ['rnd_data_platform', 'C9', 25, 750],
  ['product_pharma', 'C10', 34, 16_548],
  ['product_devices', 'C11', 35, 6_723],
  ['product_health', 'C12', 38, 1_839.4],
];
const fields: InputField[] = spec.map(([id, cell, sector, d]) => ({
  id, cell, sector, default: d, group: 'g', label: id, workbookLabel: id, sheet: 'Input', sectorName: '',
}));
const defaults = Object.fromEntries(fields.map((f) => [f.id, f.default]));

describe('parseAmount', () => {
  it('accepts plain and grouped numbers without changing them', () => {
    expect(parseAmount('22500', MAX)).toEqual({ ok: true, value: 22500 });
    expect(parseAmount(' 22,500.25 ', MAX)).toEqual({ ok: true, value: 22500.25 });
    expect(parseAmount('1839.4', MAX)).toEqual({ ok: true, value: 1839.4 });
    expect(parseAmount('0', MAX)).toEqual({ ok: true, value: 0 });
  });
  it.each(['', '   ', '-5', '-0', 'abc', '12a', '1.2.3', '22,50', '1,0000', '1e5', '.5', '5.', 'NaN', 'Infinity'])(
    'rejects %j', (raw) => {
      expect(parseAmount(raw, MAX).ok).toBe(false);
    });
  it('gives a negative-specific message', () => {
    const r = parseAmount('-100', MAX);
    expect(r.ok === false && r.error).toMatch(/ติดลบ/);
  });
  it('rejects values above the cap', () => {
    expect(parseAmount('1,000,001', MAX).ok).toBe(false);
    expect(parseAmount('1,000,000', MAX).ok).toBe(true);
  });
});

describe('formatting', () => {
  it('formats amounts with separators and no rounding', () => {
    expect(formatAmount(22500)).toBe('22,500');
    expect(formatAmount(1839.4)).toBe('1,839.4');
    expect(formatAmount(3926.4705882353)).toBe('3,926.4705882353');
  });
  it('round-trips through parse', () => {
    for (const f of fields) expect(parseAmount(formatAmount(f.default), MAX)).toEqual({ ok: true, value: f.default });
  });
  it('shows workbook fractions as percent', () => {
    expect(formatFractionAsPercent(0.0038153380703427582)).toBe('0.3815%');
  });
});

describe('scenario state', () => {
  it('default texts parse back to exactly the base case, total 55,110.4', () => {
    const parsed = parseAll(fields, defaultTexts(fields), MAX);
    const values = validValues(fields, parsed);
    expect(values).toEqual(defaults);
    expect(isBaseCase(fields, values!)).toBe(true);
    expect(totalOf(fields, parsed)).toEqual({ total: 55_110.4, complete: true });
  });
  it('one invalid field blocks calculation and marks the total incomplete', () => {
    const parsed = parseAll(fields, { ...defaultTexts(fields), rnd_data_platform: '-1' }, MAX);
    expect(validValues(fields, parsed)).toBeNull();
    expect(totalOf(fields, parsed).complete).toBe(false);
  });
  it('detects a modified scenario', () => {
    expect(isBaseCase(fields, { ...defaults, product_health: 1839.41 })).toBe(false);
  });
  it('marks results outdated only when inputs differ from the calculated ones', () => {
    const changed = { ...defaults, service_flagship: 30_000 };
    expect(isOutdated(fields, defaults, null)).toBe(false); // nothing calculated yet
    expect(isOutdated(fields, defaults, defaults)).toBe(false);
    expect(isOutdated(fields, changed, defaults)).toBe(true);
    expect(isOutdated(fields, null, defaults)).toBe(true); // invalid inputs on screen
    // reset back to the calculated base case -> current again
    expect(isOutdated(fields, { ...defaults }, defaults)).toBe(false);
  });
});
