// Splitting each hub's project budget across Year 1–3 (yearly impact page). Pure logic, no UI.
// Percentages are held as integer basis points (20.5% = 2050) so the automatic year = 100% − the
// other two is exact. The user types any two years per hub; the empty third year is calculated.
// Nothing here changes the economics: each year's amounts go through the normal calculate().
import type { InputValues } from '../types';

export const YEAR_COUNT = 3;
const FULL = 10_000; // 100% in basis points

export type PercentResult = { ok: true; bp: number } | { ok: false; error: string };

const PCT = /^\d+(\.\d{1,2})?$/;

/** Parse a percentage typed by the user: 0–100 with at most 2 decimals. Never rounds or clamps. */
export function parsePercent(raw: string): PercentResult {
  const text = raw.trim().replace(/\s*%$/, '');
  if (text === '') return { ok: false, error: 'กรุณากรอกสัดส่วน (0–100%)' };
  if (text.startsWith('-')) return { ok: false, error: 'สัดส่วนต้องไม่ติดลบ' };
  if (/^\d+\.\d{3,}$/.test(text)) return { ok: false, error: 'ทศนิยมได้ไม่เกิน 2 ตำแหน่ง' };
  if (!PCT.test(text)) return { ok: false, error: 'กรุณากรอกเฉพาะตัวเลข เช่น 20 หรือ 33.5' };
  const [int, frac = ''] = text.split('.');
  const bp = Number(int) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(bp) || bp > FULL) return { ok: false, error: 'สัดส่วนต้องไม่เกิน 100%' };
  return { ok: true, bp };
}

/** One hub's budget split into three years (million THB). */
export interface HubSplit {
  hub: string;
  budget: number;
  bp: [number, number, number];
  amounts: [number, number, number];
}

export type SplitResult = { ok: true; split: HubSplit } | { ok: false; error: string };

export const bpToPercent = (bp: number) => bp / 100;

/** Year index 0–2 (Year 1–3). */
export type YearIndex = 0 | 1 | 2;
export const YEAR_INDEXES: YearIndex[] = [0, 1, 2];
/** How many years the user types per hub; the remaining year is calculated. */
export const ENTERED_PER_HUB = 2;

/**
 * Split `budget` by basis points; the year at `auto` takes the rest (its value in `bps` is ignored).
 * Rejects entered years summing above 100%, so the automatic year is never negative. The
 * binary-rounding residual (~1e-12) goes to the year with the largest share, so a 0% year is
 * exactly 0 and the three amounts add back to the budget.
 */
export function splitHub(hub: string, budget: number, bps: readonly number[], auto: YearIndex): SplitResult {
  const editable = YEAR_INDEXES.filter((i) => i !== auto);
  const used = editable.reduce<number>((sum, i) => sum + bps[i], 0);
  if (used > FULL) {
    return { ok: false, error: `ปีที่ ${editable[0] + 1} + ปีที่ ${editable[1] + 1} รวม ${bpToPercent(used)}% เกิน 100%` };
  }
  const bp = YEAR_INDEXES.map((i) => (i === auto ? FULL - used : bps[i])) as [number, number, number];
  const amounts = bp.map((b) => (budget * b) / FULL) as [number, number, number];
  const largest = bp.indexOf(Math.max(...bp));
  amounts[largest] += budget - (amounts[0] + amounts[1] + amounts[2]);
  return { ok: true, split: { hub, budget, bp, amounts } };
}

export const percentKey = (hub: string, year: 1 | 2 | 3) => `${hub}:${year}`;
const keyOf = (hub: string, i: YearIndex) => percentKey(hub, (i + 1) as 1 | 2 | 3);

export function emptyPercentTexts(hubs: string[]): Record<string, string> {
  return Object.fromEntries(hubs.flatMap((h) => YEAR_INDEXES.map((i) => [keyOf(h, i), ''])));
}

/** A year counts as entered when the user typed anything in it (so "0" counts; invalid text shows its error). */
export const isEntered = (text: string | undefined) => (text ?? '').trim() !== '';

export interface HubAllocation {
  /** The calculated year: set only when exactly two years were entered. */
  auto: YearIndex | null;
  /** Number of years the user entered (0–3). */
  entered: number;
  /** Per year: the parsed entry, or null when the field is empty (and always null for the automatic year). */
  inputs: (PercentResult | null)[];
  /** The split, or an error; null while the hub is incomplete or an entry is invalid. */
  split: SplitResult | null;
}

/**
 * Every hub's entries and split; `splits` is set only when all hubs are complete and valid.
 * The automatic year is never chosen by the user and never stored as text: it is the one empty
 * year once exactly two years were entered. Clearing an entry makes that hub incomplete again.
 */
export function evaluateAllocation(
  hubs: string[],
  budgets: InputValues,
  texts: Record<string, string>,
): { hubs: Record<string, HubAllocation>; splits: Record<string, HubSplit> | null } {
  const out: Record<string, HubAllocation> = {};
  let allOk = true;
  const splits: Record<string, HubSplit> = {};
  for (const h of hubs) {
    const inputs = YEAR_INDEXES.map((i) => (isEntered(texts[keyOf(h, i)]) ? parsePercent(texts[keyOf(h, i)]) : null));
    const entered = inputs.filter((r) => r !== null).length;
    const auto = entered === ENTERED_PER_HUB ? YEAR_INDEXES.find((i) => inputs[i] === null)! : null;
    let split: SplitResult | null = null;
    if (entered > ENTERED_PER_HUB) {
      split = { ok: false, error: 'กรอกได้เพียง 2 ปี กรุณาล้างช่องหนึ่งออก' };
    } else if (auto !== null && inputs.every((r) => r === null || r.ok)) {
      split = splitHub(h, budgets[h], inputs.map((r) => (r && r.ok ? r.bp : 0)), auto);
    }
    out[h] = { auto, entered, inputs, split };
    if (split && split.ok) splits[h] = split.split;
    else allOk = false;
  }
  return { hubs: out, splits: allOk ? splits : null };
}

/** The hub amounts of one year (index 0–2), in the shape calculate() accepts. */
export function yearInputs(splits: Record<string, HubSplit>, year: number): InputValues {
  return Object.fromEntries(Object.values(splits).map((s) => [s.hub, s.amounts[year]]));
}

/** Sum of the three yearly values vs the project-level value (display check only). */
export function reconcileYears(yearly: number[], project: number, rtol = 1e-9): { sum: number; ok: boolean } {
  const sum = yearly.reduce((a, b) => a + b, 0);
  const scale = Math.max(Math.abs(sum), Math.abs(project));
  return { sum, ok: scale === 0 || Math.abs(sum - project) <= rtol * scale };
}

/** True when both allocations use the same basis points for every hub. */
export function sameBps(a: Record<string, HubSplit>, b: Record<string, HubSplit>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length
    && keys.every((k) => b[k] && a[k].bp.every((v, i) => v === b[k].bp[i]));
}
