export type ParseResult = { ok: true; value: number } | { ok: false; error: string };

// Plain digits ("22500.5") or correctly grouped thousands ("22,500.5").
const PLAIN = /^\d+(\.\d+)?$/;
const GROUPED = /^\d{1,3}(,\d{3})+(\.\d+)?$/;

/**
 * Parse what the user typed in a million-THB field.
 * Never rounds or clamps: anything that is not a valid amount is an error.
 */
export function parseAmount(raw: string, max: number): ParseResult {
  const text = raw.trim();
  if (text === '') return { ok: false, error: 'Enter an amount (0 or more).' };
  if (text.startsWith('-')) return { ok: false, error: 'Amount cannot be negative.' };
  if (!PLAIN.test(text) && !GROUPED.test(text)) {
    return { ok: false, error: 'Use digits only, e.g. 22,500 or 1839.4.' };
  }
  const value = Number(text.replace(/,/g, ''));
  if (!Number.isFinite(value)) return { ok: false, error: 'Amount is not a valid number.' };
  if (value > max) {
    return { ok: false, error: `Amount exceeds the maximum of ${max.toLocaleString('en-US')} million THB.` };
  }
  return { ok: true, value };
}
