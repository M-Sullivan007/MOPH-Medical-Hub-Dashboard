import { formatAmount } from '../lib/format';
import type { ParseResult } from '../lib/parse';
import type { InputField } from '../types';

interface Props {
  field: InputField;
  text: string;
  parsed: ParseResult;
  serverError?: string;
  disabled: boolean;
  onChange: (text: string) => void;
}

export function NumberField({ field, text, parsed, serverError, disabled, onChange }: Props) {
  const error = !parsed.ok ? parsed.error : serverError;
  const modified = parsed.ok ? parsed.value !== field.default : true;
  const inputId = `in-${field.id}`;

  // On blur, re-display a valid value with thousands separators. The number
  // itself is unchanged (no rounding); invalid text is left exactly as typed.
  function handleBlur() {
    if (parsed.ok) {
      const pretty = formatAmount(parsed.value);
      if (pretty !== text) onChange(pretty);
    }
  }

  // Budgets are checked per hub (on the impact page), not per field, so the hint
  // line only shows parse errors. It stays empty otherwise (it keeps its height).
  const hint = error ?? '';
  const hintClass = error ? 'field__error' : 'field__hint';

  return (
    <div className={`field${modified && !error ? ' field--modified' : ''}${error ? ' field--error' : ''}`}>
      <div className="field__head">
        <label htmlFor={inputId} className="field__label">{field.label}</label>
        {modified && !error && <span className="tag tag--plain">ปรับแล้ว</span>}
      </div>
      <div className="field__control">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={`${inputId}-hint`}
          onChange={(e) => onChange(e.target.value)}
          onBlur={handleBlur}
        />
        <span className="field__unit">ล้านบาท</span>
      </div>
      <div id={`${inputId}-hint`} className={hintClass} role={error ? 'alert' : undefined}>{hint}</div>
    </div>
  );
}
