import { describe, expect, it } from 'vitest';
import { MODEL_CONFIG } from '../model/config';
import { allocate, allocationProblems, reconcile } from './allocation';

const HUBS = ['service', 'rnd', 'product'];
const ALLOC = MODEL_CONFIG.allocations;
const split = (budgets: Record<string, number>) =>
  Object.fromEntries(allocate(budgets, ALLOC).map((r) => [r.sector, r.amount]));
const zero = { service: 0, rnd: 0, product: 0 };
// Display-level comparison: amounts are full precision, so allow binary floating-point noise only.
const close = (got: Record<number, number>, want: Record<number, number>) => {
  for (const [k, v] of Object.entries(want)) expect(got[Number(k)]).toBeCloseTo(v, 9);
};

describe('fixed allocation ratios (model/mapping.json)', () => {
  it('are valid: 16 sectors, each hub sums to 1, no sector shared', () => {
    expect(allocationProblems(HUBS, ALLOC)).toEqual([]);
    expect(ALLOC).toHaveLength(16);
    expect(Object.fromEntries(HUBS.map((h) => [h, ALLOC.filter((a) => a.hub === h).map((a) => a.sector)]))).toEqual({
      service: [26, 27, 28, 29, 30, 31, 32, 33, 36, 37],
      rnd: [40, 41],
      product: [34, 35, 38, 39],
    });
  });

  it('Test A: R&D 1,000 -> SEC40 310, SEC41 690', () => {
    const s = split({ ...zero, rnd: 1000 });
    close(s, { 40: 310, 41: 690 });
    expect(reconcile(allocate({ ...zero, rnd: 1000 }, ALLOC), 'rnd', 1000)).toEqual({ total: 1000, ok: true });
  });

  it('Test B: Service 1,000 -> 440 / 3 / 161 / 59 / 25 / 58 / 88 / 108 / 24 / 34', () => {
    const rows = allocate({ ...zero, service: 1000 }, ALLOC);
    close(Object.fromEntries(rows.map((r) => [r.sector, r.amount])),
      { 26: 440, 27: 3, 28: 161, 29: 59, 30: 25, 31: 58, 32: 88, 33: 108, 36: 24, 37: 34 });
    const r = reconcile(rows, 'service', 1000);
    expect(r.ok).toBe(true);
    expect(r.total).toBeCloseTo(1000, 9);
  });

  it('Test C: Product 1,000 -> SEC34 231, SEC35 506, SEC38 70, SEC39 193', () => {
    const rows = allocate({ ...zero, product: 1000 }, ALLOC);
    close(Object.fromEntries(rows.map((r) => [r.sector, r.amount])), { 34: 231, 35: 506, 38: 70, 39: 193 });
    expect(reconcile(rows, 'product', 1000).ok).toBe(true);
  });

  it('Test D: all zero -> every sector 0, reconciles, no NaN', () => {
    const rows = allocate(zero, ALLOC);
    expect(rows.every((r) => r.amount === 0)).toBe(true);
    for (const h of HUBS) expect(reconcile(rows, h, 0)).toEqual({ total: 0, ok: true });
  });

  it('Test E: independent hubs -> each sector only from its own hub, totals match', () => {
    const budgets = { service: 12_345.6789, rnd: 777, product: 98_765.4321 };
    const rows = allocate(budgets, ALLOC, 1_000_000);
    for (const r of rows) expect(r.amount).toBe(budgets[r.hub as keyof typeof budgets] * 1_000_000 * r.ratio);
    for (const h of HUBS) expect(reconcile(rows, h, budgets[h as keyof typeof budgets], 1_000_000).ok).toBe(true);
    // Changing one hub leaves the other hubs' sectors unchanged.
    const other = allocate({ ...budgets, rnd: 0 }, ALLOC, 1_000_000);
    rows.forEach((r, i) => expect(other[i].amount).toBe(r.hub === 'rnd' ? 0 : r.amount));
  });
});

describe('allocation configuration errors are reported, never normalised', () => {
  it('rejects a hub whose ratios do not sum to 1', () => {
    const bad = ALLOC.map((a) => (a.sector === 41 ? { ...a, ratio: 0.6 } : a));
    expect(allocationProblems(HUBS, bad).join()).toMatch(/rnd: สัดส่วนรวม/);
  });
  it('rejects a hub without any sector mapping', () => {
    expect(allocationProblems(HUBS, ALLOC.filter((a) => a.hub !== 'product')).join()).toMatch(/product: ไม่มีการกำหนดสาขา/);
  });
  it('rejects a sector allocated twice and an unknown hub', () => {
    expect(allocationProblems(HUBS, [...ALLOC, { ...ALLOC[0], hub: 'other' }]).join()).toMatch(/จัดสรรซ้ำ/);
    expect(allocationProblems(HUBS, [...ALLOC, { ...ALLOC[0], hub: 'other', sector: 1 }]).join()).toMatch(/ไม่รู้จักศูนย์กลาง/);
  });
  it('flags a split that does not reconcile', () => {
    const rows = allocate({ ...zero, rnd: 1000 }, ALLOC);
    expect(reconcile(rows, 'rnd', 1001).ok).toBe(false);
  });
});
