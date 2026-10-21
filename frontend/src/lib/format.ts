/** Thousands separators, keeping every decimal the user entered (no rounding). */
export function formatAmount(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 10 });
}

/** Display rounding for KPI figures. */
export function formatFixed(value: number, digits: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** A workbook fraction (0.0038153) shown as a percentage ("0.3815%"). */
export function formatFractionAsPercent(fraction: number, digits = 4): string {
  return `${formatFixed(fraction * 100, digits)}%`;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
