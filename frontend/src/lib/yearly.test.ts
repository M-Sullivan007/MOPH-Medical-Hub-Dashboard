import { describe, expect, it } from 'vitest';
import { REFERENCE_CASE } from '../content/introduction';
import { MODEL_COEFFICIENTS, MODEL_CONFIG } from '../model/config';
import { calculateWithModel } from '../model/engine';
import {
  emptyPercentTexts, evaluateAllocation, parsePercent, percentKey, reconcileYears, sameBps, splitHub, yearInputs,
  type YearIndex,
} from './yearly';

const HUBS = ['service', 'rnd', 'product'];
const R = { service: 20_615.93, rnd: 21_880.33, product: 20_933.07 };
const texts = (p: Record<string, [string, string]>) =>
  Object.fromEntries(Object.entries(p).flatMap(([h, [a, b]]) => [[percentKey(h, 1), a], [percentKey(h, 2), b]]));
// Brief test A: Service 20/40/40, R&D 50/30/20, Product 40/30/30.
const TEST_A = texts({ service: ['20', '40'], rnd: ['50', '30'], product: ['40', '30'] });
const calc = (inputs: Record<string, number>) => calculateWithModel(MODEL_CONFIG, MODEL_COEFFICIENTS, inputs);

describe('parsePercent', () => {
  it.each([['0', 0], ['100', 10_000], ['20', 2_000], ['33.5', 3_350], ['33.33', 3_333], [' 12.05 ', 1_205], ['40%', 4_000]])(
    'accepts %j', (t, bp) => expect(parsePercent(t)).toEqual({ ok: true, bp }));
  it.each([['', 'กรุณากรอก'], ['-5', 'ติดลบ'], ['120', 'ไม่เกิน 100%'], ['100.01', 'ไม่เกิน 100%'],
    ['12.345', 'ทศนิยม'], ['abc', 'เฉพาะตัวเลข'], ['1,5', 'เฉพาะตัวเลข'], ['.5', 'เฉพาะตัวเลข']])(
    'rejects %j without changing it', (t, msg) => {
      const r = parsePercent(t);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain(msg);
    });
});

describe('splitHub (brief test B: boundaries, every automatic year)', () => {
  it('0 / 0 puts the whole budget in the automatic Year 3', () => {
    expect(splitHub('s', 20_615.93, [0, 0, 0], 2)).toEqual({ ok: true, split: { hub: 's', budget: 20_615.93, bp: [0, 0, 10_000], amounts: [0, 0, 20_615.93] } });
  });
  it('100 / 0 puts the whole budget in Year 1', () => {
    expect(splitHub('s', 21_880.33, [10_000, 0, 0], 2)).toEqual({ ok: true, split: { hub: 's', budget: 21_880.33, bp: [10_000, 0, 0], amounts: [21_880.33, 0, 0] } });
  });
  it.each([0, 1, 2] as YearIndex[])('auto = Year %i+1: accepts 0+0, 100+0, 20+80 and rejects 60+50', (auto) => {
    const at = (a: number, b: number) => { const e = [0, 1, 2].filter((i) => i !== auto); const bps = [0, 0, 0]; bps[e[0]] = a; bps[e[1]] = b; return bps; };
    for (const [a, b, autoBp] of [[0, 0, 10_000], [10_000, 0, 0], [2_000, 8_000, 0]]) {
      const r = splitHub('s', 20_933.07, at(a, b), auto);
      expect(r.ok && r.split.bp[auto]).toBe(autoBp);
      expect(r.ok && r.split.bp.reduce((x, y) => x + y, 0)).toBe(10_000);
      if (autoBp === 0) expect(r.ok && r.split.amounts[auto]).toBe(0);
    }
    const bad = splitHub('s', 1_000, at(6_000, 5_000), auto);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain('110%');
  });
  it('ignores whatever value sits in the automatic year', () => {
    expect(splitHub('s', 100, [2_000, 9_999, 3_000], 1)).toEqual(splitHub('s', 100, [2_000, 0, 3_000], 1));
  });
  it('reconciles every split of awkward budgets back to the budget', () => {
    for (const budget of [20_615.93, 21_880.33, 20_933.07, 0.1, 12_345.6789, 1_000_000]) {
      for (const auto of [0, 1, 2] as YearIndex[]) {
        for (const [a, b] of [[3_333, 3_333], [1, 9_998], [2_000, 4_000], [5_000, 5_000], [7, 13]]) {
          const bps = [a, b, 0]; bps.splice(auto, 0, 0); bps.length = 3;
          const r = splitHub('s', budget, bps, auto);
          if (!r.ok) throw new Error(r.error);
          const [y1, y2, y3] = r.split.amounts;
          expect(Math.abs(y1 + y2 + y3 - budget)).toBeLessThanOrEqual(1e-9);
          expect(Math.min(y1, y2, y3)).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});

describe('evaluateAllocation (brief test A and cases A/B/C)', () => {
  it('computes the yearly amounts of each hub from its own budget (Year 3 automatic)', () => {
    const { splits } = evaluateAllocation(HUBS, R, TEST_A);
    expect(splits).not.toBeNull();
    const amounts = Object.fromEntries(Object.entries(splits!).map(([h, s]) => [h, s.amounts.map((v) => Math.round(v * 1e6) / 1e6)]));
    expect(amounts).toEqual({
      service: [4_123.186, 8_246.372, 8_246.372],
      rnd: [10_940.165, 6_564.099, 4_376.066],
      product: [8_373.228, 6_279.921, 6_279.921],
    });
    expect(splits!.rnd.bp).toEqual([5_000, 3_000, 2_000]);
    const yearTotals = [0, 1, 2].map((y) => Object.values(yearInputs(splits!, y)).reduce((a, b) => a + b, 0));
    expect(Math.abs(yearTotals[0] + yearTotals[1] + yearTotals[2] - 63_429.33)).toBeLessThanOrEqual(1e-8);
  });
  it.each([
    ['A: Year 1 + Year 3 entered → Year 2 calculated', ['20', '', '40'], 1, [2_000, 4_000, 4_000]],
    ['B: Year 2 + Year 3 entered → Year 1 calculated', ['', '30', '40'], 0, [3_000, 3_000, 4_000]],
    ['C: Year 1 + Year 2 entered → Year 3 calculated', ['20', '30', ''], 2, [2_000, 3_000, 5_000]],
  ] as const)('case %s, for every hub on its own', (_n, vals, auto, bp) => {
    for (const hub of HUBS) {
      const t = { ...TEST_A, [percentKey(hub, 1)]: vals[0], [percentKey(hub, 2)]: vals[1], [percentKey(hub, 3)]: vals[2] };
      const ev = evaluateAllocation(HUBS, R, t);
      expect(ev.hubs[hub].auto).toBe(auto);
      expect(ev.hubs[hub].entered).toBe(2);
      expect(ev.hubs[hub].inputs[auto]).toBeNull();
      expect(ev.splits![hub].bp).toEqual(bp);
      for (const other of HUBS.filter((h) => h !== hub)) expect(ev.hubs[other].auto).toBe(2); // others untouched
    }
  });
  it('detects the missing year whatever order the two years are typed in', () => {
    const steps: [1 | 2 | 3, string][] = [[3, '40'], [1, '20']];
    let t = { ...TEST_A, [percentKey('rnd', 1)]: '', [percentKey('rnd', 2)]: '' };
    for (const [year, v] of steps) t = { ...t, [percentKey('rnd', year)]: v };
    expect(evaluateAllocation(HUBS, R, t).hubs.rnd.auto).toBe(1);
    expect(evaluateAllocation(HUBS, R, t).splits!.rnd.bp).toEqual([2_000, 4_000, 4_000]);
  });
  it('clearing an entry makes the hub incomplete; the calculated year is never stored as an entry', () => {
    // Y1 20 + Y2 30 → Y3 calculated 50
    let t = { ...emptyPercentTexts(HUBS), ...TEST_A, [percentKey('service', 1)]: '20', [percentKey('service', 2)]: '30' };
    let ev = evaluateAllocation(HUBS, R, t);
    expect(ev.hubs.service.auto).toBe(2);
    expect(t[percentKey('service', 3)]).toBe(''); // 50 lives only in the split, not in the texts
    // clear Y2 → Y2 and Y3 are both empty inputs again, Y1 keeps 20
    t = { ...t, [percentKey('service', 2)]: '' };
    ev = evaluateAllocation(HUBS, R, t);
    expect(ev.hubs.service).toMatchObject({ auto: null, entered: 1, split: null });
    expect(ev.hubs.service.inputs[1]).toBeNull();
    expect(ev.hubs.service.inputs[2]).toBeNull();
    expect(ev.splits).toBeNull(); // the yearly calculation is blocked
    // enter Y3 40 → Y2 calculated 40
    t = { ...t, [percentKey('service', 3)]: '40' };
    ev = evaluateAllocation(HUBS, R, t);
    expect(ev.hubs.service.auto).toBe(1);
    expect(ev.splits!.service.bp).toEqual([2_000, 4_000, 4_000]);
  });
  it('treats 0 as an entry, not as empty', () => {
    const t = { ...TEST_A, [percentKey('product', 1)]: '0', [percentKey('product', 2)]: '60' };
    const ev = evaluateAllocation(HUBS, R, t);
    expect(ev.hubs.product.entered).toBe(2);
    expect(ev.splits!.product.bp).toEqual([0, 6_000, 4_000]);
    expect(ev.splits!.product.amounts[0]).toBe(0);
  });
  it.each([['0', '0', [0, 0, 10_000]], ['0', '100', [0, 10_000, 0]], ['100', '0', [10_000, 0, 0]], ['20', '80', [2_000, 8_000, 0]]] as const)(
    'accepts %s + %s', (a, b, bp) => {
      const ev = evaluateAllocation(HUBS, R, { ...TEST_A, [percentKey('service', 1)]: a, [percentKey('service', 2)]: b });
      expect(ev.splits!.service.bp).toEqual(bp);
    });
  it('rejects 60 + 50, negatives, values above 100 and a third entry, without touching the texts', () => {
    for (const [a, b, msg] of [['60', '50', '110%'], ['-5', '30', 'ติดลบ'], ['120', '0', 'ไม่เกิน 100%']]) {
      const t = { ...TEST_A, [percentKey('service', 1)]: a, [percentKey('service', 3)]: b, [percentKey('service', 2)]: '' };
      const ev = evaluateAllocation(HUBS, R, t);
      expect(ev.splits).toBeNull();
      const errors = [ev.hubs.service.split && !ev.hubs.service.split.ok ? ev.hubs.service.split.error : '',
        ...ev.hubs.service.inputs.map((r) => (r && !r.ok ? r.error : ''))].join(' ');
      expect(errors).toContain(msg);
      expect(t[percentKey('service', 1)]).toBe(a);
    }
    const three = evaluateAllocation(HUBS, R, { ...TEST_A, [percentKey('service', 3)]: '40' });
    expect(three.hubs.service.split).toEqual({ ok: false, error: 'กรอกได้เพียง 2 ปี กรุณาล้างช่องหนึ่งออก' });
    expect(three.hubs.service.auto).toBeNull();
  });
  it('starts empty and blocks the calculation until every hub is valid', () => {
    expect(evaluateAllocation(HUBS, R, emptyPercentTexts(HUBS)).splits).toBeNull();
    const bad = evaluateAllocation(HUBS, R, { ...TEST_A, [percentKey('product', 1)]: '60', [percentKey('product', 2)]: '50' });
    expect(bad.splits).toBeNull();
    expect(bad.hubs.product.split?.ok).toBe(false);
    expect(bad.hubs.service.split?.ok).toBe(true);
  });
  it('rejects bad editable values and leaves the texts unchanged', () => {
    for (const v of ['-5', '120', '12.345']) {
      const t = { ...TEST_A, [percentKey('rnd', 3)]: v };
      const ev = evaluateAllocation(HUBS, R, { ...t, [percentKey('rnd', 2)]: '' });
      expect(ev.splits).toBeNull();
      expect(ev.hubs.rnd.inputs[2]?.ok).toBe(false);
      expect(t[percentKey('rnd', 3)]).toBe(v);
    }
  });
  it('compares allocations by value, not by text or by which year was calculated', () => {
    const a = evaluateAllocation(HUBS, R, TEST_A).splits!;
    const b = evaluateAllocation(HUBS, R, { ...TEST_A, [percentKey('service', 1)]: '20.00' }).splits!;
    const c = evaluateAllocation(HUBS, R, { ...TEST_A, [percentKey('service', 1)]: '21' }).splits!;
    const d = evaluateAllocation(HUBS, R, { ...TEST_A, [percentKey('service', 2)]: '', [percentKey('service', 3)]: '40' }).splits!;
    expect(sameBps(a, b)).toBe(true);
    expect(sameBps(a, c)).toBe(false);
    expect(sameBps(a, d)).toBe(true);
  });
});

describe('yearly SAM runs (brief test C: isolation, with the generated engine)', () => {
  it('repeats give identical results, the project result is unchanged, and the years add up', () => {
    const splits = evaluateAllocation(HUBS, R, TEST_A).splits!;
    const project = calc(R).results;
    const years = [0, 1, 2].map((y) => calc(yearInputs(splits, y)).results);
    const again = [0, 1, 2].map((y) => calc(yearInputs(splits, y)).results);
    expect(again).toEqual(years);
    expect(calc(R).results).toEqual(project);
    expect(reconcileYears(years.map((r) => r.totalImpact.value), project.totalImpact.value).ok).toBe(true);
    expect(reconcileYears(years.map((r) => r.gdpChange.value), project.gdpChange.value).ok).toBe(true);
    expect(years.every((r) => r.totalImpact.value > 0)).toBe(true);
  });
  it('reconcileYears flags a mismatch and accepts all-zero', () => {
    expect(reconcileYears([1, 2, 3], 6.0001).ok).toBe(false);
    expect(reconcileYears([0, 0, 0], 0).ok).toBe(true);
  });
});

describe('R&D-led reference case (brief test E)', () => {
  it('has the fixed budgets totalling 63,429.33 and equals the page defaults', () => {
    expect(REFERENCE_CASE.budgets).toEqual(R);
    const total = Object.values(REFERENCE_CASE.budgets).reduce((a, b) => a + b, 0);
    expect(Math.round(total * 100) / 100).toBe(63_429.33);
    expect(Object.fromEntries(MODEL_CONFIG.inputs.map((f) => [f.id, f.default]))).toEqual(R);
    expect(Object.isFrozen(REFERENCE_CASE.budgets)).toBe(true); // not editable at run time
  });
  it('gets its results from the SAM engine (0.500% of base-year VA)', () => {
    const r = calc({ ...REFERENCE_CASE.budgets }).results;
    expect((r.gdpChange.value * 100).toFixed(3)).toBe('0.500');
    expect(Math.round(r.totalImpact.value / 1e4) / 100).toBe(192_855.19);
  });
});
