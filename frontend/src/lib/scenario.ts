import type { InputField, InputValues } from '../types';
import { formatAmount } from './format';
import { parseAmount, type ParseResult } from './parse';

export function defaultValues(fields: InputField[]): InputValues {
  return Object.fromEntries(fields.map((f) => [f.id, f.default]));
}

export function defaultTexts(fields: InputField[]): Record<string, string> {
  return Object.fromEntries(fields.map((f) => [f.id, formatAmount(f.default)]));
}

export function parseAll(fields: InputField[], texts: Record<string, string>, max: number): Record<string, ParseResult> {
  return Object.fromEntries(fields.map((f) => [f.id, parseAmount(texts[f.id] ?? '', max)]));
}

/** All 7 values if every field is valid, otherwise null. */
export function validValues(fields: InputField[], parsed: Record<string, ParseResult>): InputValues | null {
  const out: InputValues = {};
  for (const f of fields) {
    const p = parsed[f.id];
    if (!p || !p.ok) return null;
    out[f.id] = p.value;
  }
  return out;
}

export function sameValues(fields: InputField[], a: InputValues, b: InputValues): boolean {
  return fields.every((f) => a[f.id] === b[f.id]);
}

export function isBaseCase(fields: InputField[], values: InputValues): boolean {
  return fields.every((f) => values[f.id] === f.default);
}

/**
 * Results are current only if the inputs on screen are valid and identical to
 * the inputs of the last successful calculation.
 */
export function isOutdated(fields: InputField[], current: InputValues | null, calculated: InputValues | null): boolean {
  if (!calculated) return false;
  if (!current) return true;
  return !sameValues(fields, current, calculated);
}

/** Sum of the valid fields (invalid ones are skipped and reported separately). */
export function totalOf(fields: InputField[], parsed: Record<string, ParseResult>): { total: number; complete: boolean } {
  let total = 0;
  let complete = true;
  for (const f of fields) {
    const p = parsed[f.id];
    if (p && p.ok) total += p.value;
    else complete = false;
  }
  // Remove binary floating-point noise (e.g. 55110.399999999994) for display only.
  return { total: Math.round(total * 1e8) / 1e8, complete };
}
