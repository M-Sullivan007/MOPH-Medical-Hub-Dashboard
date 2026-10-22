import { describe, expect, it } from 'vitest';
import comparison from '../../../model/validation/excel-comparison.json';
import netlifyToml from '../../../netlify.toml?raw';
import { MODEL_COEFFICIENTS, MODEL_CONFIG } from './config';
import { calculateWithModel, ModelInputError } from './engine';

const RTOL = 1e-12;
const rel = (a: number, b: number) => (a === b ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)));
const base = Object.fromEntries(MODEL_CONFIG.inputs.map((f) => [f.id, f.default]));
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

  it('reproduces golden case A (dashboard base case)', () => {
    const r = calc(base);
    expect(rel(r.totalImpact.value, 161_424_279_558.78577)).toBeLessThanOrEqual(RTOL);
    expect(rel(r.gdpChange.value, 0.0038153380703427582)).toBeLessThanOrEqual(RTOL);
  });

  it('reproduces golden case B (scenario stored in the workbook)', () => {
    const r = calc({
      service_flagship: 22_250, service_marketplace: 3_926.4705882352939, rnd_clinical_trial: 6_778,
      rnd_data_platform: 2_259.3333333333335, product_pharma: 23_640, product_devices: 10_280, product_health: 3_080,
    });
    expect(rel(r.totalImpact.value, 212_205_653_549.28036)).toBeLessThanOrEqual(RTOL);
    expect(rel(r.gdpChange.value, 0.0049963794606525981)).toBeLessThanOrEqual(RTOL);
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
    ['negative', { ...base, product_health: -1 }, 'product_health'],
    ['NaN', { ...base, product_health: Number.NaN }, 'product_health'],
    ['infinite', { ...base, product_health: Number.POSITIVE_INFINITY }, 'product_health'],
    ['above the maximum', { ...base, product_health: 1_000_001 }, 'product_health'],
    ['text', { ...base, product_health: '5' }, 'product_health'],
  ])('rejects %s', (_n, inputs, field) => fails(inputs, field));
  it('rejects a missing field', () => {
    const { product_health: _omit, ...rest } = base;
    fails(rest, 'product_health');
  });
  it('rejects an unknown field', () => fails({ ...base, extra: 1 }));
  it('accepts the maximum exactly', () => {
    expect(() => calc({ ...base, product_health: 1_000_000 })).not.toThrow();
  });
});

describe('config from model/mapping.json', () => {
  it('keeps the 7 input mappings, defaults and the 2 output cells', () => {
    expect(MODEL_CONFIG.inputs.map((f) => [f.sheet, f.cell, f.sector, f.default])).toEqual([
      ['Input', 'C6', 26, 22_500], ['Input', 'C7', 25, 2_500], ['Input', 'C8', 40, 4_250], ['Input', 'C9', 25, 750],
      ['Input', 'C10', 34, 16_548], ['Input', 'C11', 35, 6_723], ['Input', 'C12', 38, 1_839.4],
    ]);
    expect([MODEL_CONFIG.outputs.gdpChange.cell, MODEL_CONFIG.outputs.totalImpact.cell]).toEqual(['G62', 'C62']);
    expect(MODEL_CONFIG.groups.map((g) => g.id)).toEqual(['service', 'rnd', 'product']);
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
