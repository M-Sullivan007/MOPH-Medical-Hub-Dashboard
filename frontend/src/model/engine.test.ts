import { describe, expect, it } from 'vitest';
import comparison from '../../../model/validation/excel-comparison.json';
import netlifyToml from '../../../netlify.toml?raw';
import { MODEL_COEFFICIENTS, MODEL_CONFIG } from './config';
import { calculateWithModel, ModelInputError } from './engine';

const RTOL = 1e-12;
const rel = (a: number, b: number) => (a === b ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)));
const base = Object.fromEntries(MODEL_CONFIG.inputs.map((f) => [f.id, f.default]));
// Golden A: the former defaults 25,000 / 5,000 / 37,000 (compare_excel.py "base case", 2026-10-29,
// corrected workbook eb3c7bac…). Pinned to explicit inputs since the defaults changed on 2026-12-02.
const CASE_A = { service: 25_000, rnd: 5_000, product: 37_000 };
const GOLDEN_A = [194_721_277_089.40045, 0.004799161324386697] as const;
// Golden R: the R&D-led reference case (= the defaults since 2026-12-02), real Excel via
// backend/excel_engine.py on 2026-12-02, workbook eb3c7bac….
const CASE_R = { service: 20_615.93, rnd: 21_880.33, product: 20_933.07 };
const GOLDEN_R = [192_855_188_351.5799, 0.004999964487474857] as const;
const calc = (inputs: Record<string, number>) => calculateWithModel(MODEL_CONFIG, MODEL_COEFFICIENTS, inputs).results;

describe('generated SAM engine vs Excel', () => {
  it('uses coefficients generated from the same workbook the Excel comparison ran on', () => {
    expect(comparison.workbookSha256).toBe(MODEL_COEFFICIENTS.source.workbookSha256);
    expect(comparison.failed).toBe(0);
  });

  it.each(comparison.scenarios.map((s) => [s.name, s] as const))('matches Excel: %s', (_name, s) => {
    const r = calc(s.inputsMillion);
    expect(rel(r.totalImpact.value, s.excel.totalImpact)).toBeLessThanOrEqual(RTOL);
    expect(rel(r.gdpChange.value, s.excel.gdpChange)).toBeLessThanOrEqual(RTOL);
  });

  it('reproduces golden case A (former base case 25,000 / 5,000 / 37,000, from Excel)', () => {
    const r = calc(CASE_A);
    expect(rel(r.totalImpact.value, GOLDEN_A[0])).toBeLessThanOrEqual(RTOL);
    expect(rel(r.gdpChange.value, GOLDEN_A[1])).toBeLessThanOrEqual(RTOL);
  });

  it('reproduces golden case R (R&D-led reference = the defaults, from Excel)', () => {
    expect(base).toEqual(CASE_R);
    const r = calc(CASE_R);
    expect(rel(r.totalImpact.value, GOLDEN_R[0])).toBeLessThanOrEqual(RTOL);
    expect(rel(r.gdpChange.value, GOLDEN_R[1])).toBeLessThanOrEqual(RTOL);
  });

  it('is linear: doubling every hub doubles both outputs', () => {
    const r = calc(Object.fromEntries(Object.entries(CASE_A).map(([k, v]) => [k, 2 * v])));
    expect(rel(r.totalImpact.value, 2 * GOLDEN_A[0])).toBeLessThanOrEqual(RTOL);
    expect(rel(r.gdpChange.value, 2 * GOLDEN_A[1])).toBeLessThanOrEqual(RTOL);
  });

  it('gives zero impact for zero investment and reports cells, engine and provenance', () => {
    const res = calculateWithModel(MODEL_CONFIG, MODEL_COEFFICIENTS, Object.fromEntries(MODEL_CONFIG.inputs.map((f) => [f.id, 0])));
    expect(res.results.totalImpact).toEqual({ cell: 'Output!C62', value: 0, unit: 'baht' });
    expect(res.results.gdpChange).toEqual({ cell: 'Output!G62', value: 0, unit: 'fraction' });
    expect(res.engine).toBe('sam-coefficients');
    expect(res.workbookSha256).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('engine input validation (same rules as backend/validation.py)', () => {
  const fails = (inputs: Record<string, unknown>, field?: string) => {
    let err: unknown;
    try {
      calculateWithModel(MODEL_CONFIG, MODEL_COEFFICIENTS, inputs as Record<string, number>);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ModelInputError);
    if (field) expect(Object.keys((err as ModelInputError).fields)).toEqual([field]);
  };
  it.each([
    ['negative', { ...base, product: -1 }, 'product'],
    ['NaN', { ...base, product: Number.NaN }, 'product'],
    ['infinite', { ...base, product: Number.POSITIVE_INFINITY }, 'product'],
    ['above the maximum', { ...base, product: 1_000_001 }, 'product'],
    ['text', { ...base, product: '5' }, 'product'],
  ])('rejects %s', (_n, inputs, field) => fails(inputs, field));
  it('rejects a missing field', () => {
    const { product: _omit, ...rest } = base;
    fails(rest, 'product');
  });
  it('rejects an unknown field', () => fails({ ...base, extra: 1 }));
  it('accepts the maximum exactly', () => {
    expect(() => calc({ ...base, product: 1_000_000 })).not.toThrow();
  });
});

describe('config from model/mapping.json', () => {
  it('has 3 hub inputs with the R&D-led defaults, 16 allocated sectors and the 2 output cells', () => {
    expect(MODEL_CONFIG.inputs.map((f) => [f.id, f.group, f.default])).toEqual([
      ['service', 'service', 20_615.93], ['rnd', 'rnd', 21_880.33], ['product', 'product', 20_933.07],
    ]);
    expect(MODEL_CONFIG.allocations.map((a) => [a.sector, a.ratio])).toEqual([
      [26, 0.44], [27, 0.003], [28, 0.161], [29, 0.059], [30, 0.025], [31, 0.058], [32, 0.088], [33, 0.108],
      [36, 0.024], [37, 0.034], [34, 0.231], [35, 0.506], [38, 0.07], [39, 0.193], [40, 0.31], [41, 0.69],
    ]);
    expect(Object.keys(MODEL_COEFFICIENTS.sectors).sort()).toEqual(MODEL_CONFIG.allocations.map((a) => String(a.sector)).sort());
    expect([MODEL_CONFIG.outputs.gdpChange.cell, MODEL_CONFIG.outputs.totalImpact.cell]).toEqual(['G62', 'C62']);
    expect(MODEL_CONFIG.groups.map((g) => g.id)).toEqual(['service', 'rnd', 'product']);
  });
});

describe('engine refuses a broken allocation configuration', () => {
  it('rejects ratios that do not sum to 1 instead of normalising them', () => {
    const bad = { ...MODEL_CONFIG, allocations: MODEL_CONFIG.allocations.map((a) => (a.sector === 40 ? { ...a, ratio: 0.3 } : a)) };
    expect(() => calculateWithModel(bad, MODEL_COEFFICIENTS, base)).toThrow(ModelInputError);
  });
  it('rejects a sector without coefficients', () => {
    const { '41': _drop, ...sectors } = MODEL_COEFFICIENTS.sectors;
    expect(() => calculateWithModel(MODEL_CONFIG, { ...MODEL_COEFFICIENTS, sectors }, base)).toThrow(/สาขา 41/);
  });
});

describe('netlify.toml', () => {
  it('builds the frontend folder, runs the tests, publishes dist and blocks indexing', () => {
    expect(netlifyToml).toMatch(/base\s*=\s*"frontend"/);
    expect(netlifyToml).toMatch(/command\s*=\s*"npm test && npm run build"/);
    expect(netlifyToml).toMatch(/publish\s*=\s*"dist"/);
    expect(netlifyToml).toMatch(/X-Robots-Tag\s*=\s*"noindex, nofollow"/);
    expect(netlifyToml).not.toMatch(/VITE_ENGINE\s*=\s*"excel"/);
  });
});
