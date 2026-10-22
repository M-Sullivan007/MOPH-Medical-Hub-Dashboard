import { describe, expect, it } from 'vitest';
import type { InputField } from '../types';
import { parseAmount } from './parse';
import { hashFor, neighbours, PAGES, parseHash } from './routes';
import { hubBudgetStatus, hubSubtotals } from './scenario';

describe('routes', () => {
  it('has exactly the three pages in order', () => {
    expect(PAGES.map((p) => p.id)).toEqual(['cover', 'introduction', 'dashboard']);
  });
  it.each([
    ['', 'cover'], ['#', 'cover'], ['#/', 'cover'], ['#/introduction', 'introduction'],
    ['#/dashboard', 'dashboard'], ['#/DASHBOARD/', 'dashboard'], ['#dashboard', 'dashboard'],
    // old links to the former input and output pages
    ['#/input', 'dashboard'], ['#/output/', 'dashboard'], ['#/OUTPUT', 'dashboard'],
    ['#/nope', 'cover'], ['#/cover', 'cover'],
  ])('parses %j as %s', (hash, page) => {
    expect(parseHash(hash)).toBe(page);
  });
  it('round-trips every page through its hash', () => {
    for (const p of PAGES) expect(parseHash(hashFor(p.id))).toBe(p.id);
  });
  it('gives previous and next pages', () => {
    expect(neighbours('cover')).toEqual({ prev: null, next: 'introduction' });
    expect(neighbours('introduction')).toEqual({ prev: 'cover', next: 'dashboard' });
    expect(neighbours('dashboard')).toEqual({ prev: 'introduction', next: null });
  });
});

describe('hubSubtotals', () => {
  const spec: [string, string, number][] = [
    ['service_flagship', 'service', 22_500], ['service_marketplace', 'service', 2_500],
    ['rnd_clinical_trial', 'rnd', 4_250], ['rnd_data_platform', 'rnd', 750],
    ['product_pharma', 'product', 16_548], ['product_devices', 'product', 6_723], ['product_health', 'product', 1_839.4],
  ];
  const fields: InputField[] = spec.map(([id, group, d]) => ({
    id, group, default: d, cell: 'C', sector: 0, label: id, workbookLabel: id, sheet: 'Input', sectorName: '',
  }));
  const groups = [{ id: 'service' }, { id: 'rnd' }, { id: 'product' }];
  const parse = (texts: Record<string, string>) =>
    Object.fromEntries(fields.map((f) => [f.id, parseAmount(texts[f.id] ?? String(f.default), 1_000_000)]));

  it('matches the base-case hub split 25,000 / 5,000 / 25,110.4', () => {
    const s = hubSubtotals(fields, groups, parse({}));
    expect(s.service).toEqual({ total: 25_000, base: 25_000, complete: true });
    expect(s.rnd).toEqual({ total: 5_000, base: 5_000, complete: true });
    expect(s.product).toEqual({ total: 25_110.4, base: 25_110.4, complete: true });
  });
  it('marks only the hub with an invalid field as incomplete', () => {
    const s = hubSubtotals(fields, groups, parse({ rnd_data_platform: 'abc', service_flagship: '30,000' }));
    expect(s.rnd).toEqual({ total: 4_250, base: 5_000, complete: false });
    expect(s.service).toEqual({ total: 32_500, base: 25_000, complete: true });
    expect(s.product.complete).toBe(true);
  });
});

describe('hubBudgetStatus', () => {
  it('is within budget below the hub budget and reports what remains', () => {
    expect(hubBudgetStatus(28_562.4, 37_000)).toEqual({ over: false, amount: 8_437.6 });
  });
  it('treats a total equal to the budget as within budget', () => {
    expect(hubBudgetStatus(25_000, 25_000)).toEqual({ over: false, amount: 0 });
  });
  it('reports the excess when the hub total is over budget', () => {
    expect(hubBudgetStatus(6_750, 5_000)).toEqual({ over: true, amount: 1_750 });
  });
  it('removes floating-point noise from decimal totals', () => {
    expect(hubBudgetStatus(16_548 + 6_723 + 1_839.4, 37_000)).toEqual({ over: false, amount: 11_889.6 });
    expect(hubBudgetStatus(5_000.1, 5_000)).toEqual({ over: true, amount: 0.1 });
  });
});
