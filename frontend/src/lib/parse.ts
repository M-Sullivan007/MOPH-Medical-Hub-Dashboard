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
  if (text === '') return { ok: false, error: 'กรุณากรอกจำนวนเงิน (ตั้งแต่ 0 ขึ้นไป)' };
  if (text.startsWith('-')) return { ok: false, error: 'จำนวนเงินต้องไม่ติดลบ' };
  if (!PLAIN.test(text) && !GROUPED.test(text)) {
    return { ok: false, error: 'กรุณากรอกเฉพาะตัวเลข เช่น 22,500 หรือ 1839.4' };
  }
  const value = Number(text.replace(/,/g, ''));
  if (!Number.isFinite(value)) return { ok: false, error: 'จำนวนเงินไม่ถูกต้อง' };
  if (value > max) {
    return { ok: false, error: `จำนวนเงินเกินวงเงินสูงสุด ${max.toLocaleString('en-US')} ล้านบาท` };
  }
  return { ok: true, value };
}
