// Split each hub budget across its SAM sectors with the fixed ratios in model/mapping.json.
// Same rules as backend/allocation.py. The ratios are configuration: checked, never
// normalised or adjusted. An input step only; the economics stay in the SAM model.
import type { Allocation, InputValues } from '../types';

export const RATIO_TOLERANCE = 1e-12; // |sum of a hub's ratios - 1|
export const RECONCILE_RTOL = 1e-9; // |sum of sector amounts - hub budget|, relative to the budget

export interface SectorAmount extends Allocation {
  amount: number; // budget × unit × ratio, full precision
}

/** Problems with the allocation configuration (empty = valid). */
export function allocationProblems(hubIds: string[], allocations: Allocation[]): string[] {
  const problems: string[] = [];
  const sectors = new Set<number>();
  for (const a of allocations) {
    const where = `สาขา ${a.sector} (${a.hub})`;
    if (!hubIds.includes(a.hub)) problems.push(`${where}: ไม่รู้จักศูนย์กลาง`);
    if (typeof a.ratio !== 'number' || !Number.isFinite(a.ratio) || a.ratio <= 0 || a.ratio > 1) {
      problems.push(`${where}: สัดส่วนต้องอยู่ระหว่าง 0 ถึง 1`);
    }
    if (!Number.isInteger(a.sector) || a.sector < 1 || a.sector > 42) problems.push(`${where}: รหัสสาขาไม่ถูกต้อง`);
    else if (sectors.has(a.sector)) problems.push(`${where}: จัดสรรซ้ำ`);
    sectors.add(a.sector);
  }
  for (const h of hubIds) {
    const ratios = allocations.filter((a) => a.hub === h).map((a) => a.ratio);
    const sum = ratios.reduce((s, r) => s + r, 0);
    if (!ratios.length) problems.push(`${h}: ไม่มีการกำหนดสาขา`);
    else if (Math.abs(sum - 1) > RATIO_TOLERANCE) problems.push(`${h}: สัดส่วนรวมเท่ากับ ${sum} ไม่ใช่ 1`);
  }
  return problems;
}

/** Sector amounts in mapping order; `unit` = 1 for million THB, 1,000,000 for baht. */
export function allocate(budgets: InputValues, allocations: Allocation[], unit = 1): SectorAmount[] {
  return allocations.map((a) => ({ ...a, amount: budgets[a.hub] * unit * a.ratio }));
}

/** A hub's allocated total and whether it equals the budget within RECONCILE_RTOL. */
export function reconcile(rows: SectorAmount[], hub: string, budget: number, unit = 1): { total: number; ok: boolean } {
  const total = rows.filter((r) => r.hub === hub).reduce((s, r) => s + r.amount, 0);
  const want = budget * unit;
  return { total, ok: Math.abs(total - want) <= RECONCILE_RTOL * Math.max(1, Math.abs(want)) };
}
