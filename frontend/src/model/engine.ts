// The generated SAM engine: the 3 hub budgets are split into sector amounts with the
// fixed ratios (lib/allocation.ts), then each amount times the per-sector coefficient that
// model/generator/build.py derives from the workbook (validated against Excel by
// model/validation/compare_excel.py). Never edit the coefficients by hand.
import { allocate, allocationProblems, reconcile } from '../lib/allocation';
import type { CalculationResponse, DashboardConfig, InputValues } from '../types';

export interface SamCoefficients {
  source: { workbookFile: string; workbookSha256: string };
  sectors: Record<string, { totalImpactPerBaht: number; gdpChangePerBaht: number }>;
}

export const ENGINE_NAME = 'sam-coefficients';

export class ModelInputError extends Error {
  constructor(message: string, public fields: Record<string, string> = {}) {
    super(message);
  }
}

/** Same rules and Thai messages as backend/validation.py. */
function validate(config: DashboardConfig, inputs: InputValues): void {
  const known = new Set(config.inputs.map((f) => f.id));
  const unknown = Object.keys(inputs).filter((k) => !known.has(k)).sort();
  if (unknown.length) throw new ModelInputError('ไม่รู้จักรายการงบประมาณ: ' + unknown.join(', '));
  const errors: Record<string, string> = {};
  for (const f of config.inputs) {
    const v: unknown = inputs[f.id];
    if (!(f.id in inputs)) errors[f.id] = 'ไม่มีค่างบประมาณ';
    else if (typeof v !== 'number') errors[f.id] = 'ต้องเป็นตัวเลข';
    else if (!Number.isFinite(v)) errors[f.id] = 'ต้องเป็นตัวเลขที่มีค่าจำกัด';
    else if (v < 0) errors[f.id] = 'ต้องไม่ติดลบ';
    else if (v > config.maxInputMillion) {
      errors[f.id] = `เกินวงเงินสูงสุด ${config.maxInputMillion.toLocaleString('en-US')} ล้านบาท`;
    }
  }
  if (Object.keys(errors).length) throw new ModelInputError('มีค่างบประมาณบางรายการไม่ถูกต้อง', errors);
}

/** Output!C62 and Output!G62 for the given hub budgets (million THB). */
export function calculateWithModel(
  config: DashboardConfig,
  coefficients: SamCoefficients,
  inputs: InputValues,
  now: Date = new Date(),
): CalculationResponse {
  validate(config, inputs);
  const problems = allocationProblems(config.inputs.map((f) => f.id), config.allocations);
  if (problems.length) throw new ModelInputError('การตั้งค่าสัดส่วนการจัดสรรไม่ถูกต้อง: ' + problems.join('; '));
  const rows = allocate(inputs, config.allocations, 1_000_000);
  for (const f of config.inputs) {
    if (!reconcile(rows, f.id, inputs[f.id], 1_000_000).ok) {
      throw new ModelInputError(`ยอดจัดสรรของ ${f.id} ไม่ตรงกับงบประมาณ`);
    }
  }
  let total = 0;
  let gdp = 0;
  for (const a of rows) {
    const c = coefficients.sectors[String(a.sector)];
    if (!c) throw new ModelInputError(`ไม่มีค่าสัมประสิทธิ์ของสาขา ${a.sector} กรุณาสร้างแบบจำลองใหม่`);
    total += a.amount * c.totalImpactPerBaht;
    gdp += a.amount * c.gdpChangePerBaht;
  }
  return {
    results: {
      gdpChange: { cell: `${config.outputs.gdpChange.sheet}!${config.outputs.gdpChange.cell}`, value: gdp, unit: 'fraction' },
      totalImpact: { cell: `${config.outputs.totalImpact.sheet}!${config.outputs.totalImpact.cell}`, value: total, unit: 'baht' },
    },
    inputsMillion: Object.fromEntries(config.inputs.map((f) => [f.id, inputs[f.id]])),
    calculatedAt: now.toISOString(),
    engine: ENGINE_NAME,
    workbook: coefficients.source.workbookFile,
    workbookSha256: coefficients.source.workbookSha256,
  };
}
