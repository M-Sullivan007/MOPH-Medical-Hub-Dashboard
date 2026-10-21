import { formatAmount } from '../lib/format';
import type { ParseResult } from '../lib/parse';
import type { DashboardConfig } from '../types';
import { NumberField } from './NumberField';

interface Props {
  config: DashboardConfig;
  texts: Record<string, string>;
  parsed: Record<string, ParseResult>;
  serverFieldErrors: Record<string, string>;
  total: { total: number; complete: boolean };
  disabled: boolean;
  onChange: (id: string, text: string) => void;
}

export function InvestmentPanel({ config, texts, parsed, serverFieldErrors, total, disabled, onChange }: Props) {
  const baseTotal = config.inputs.reduce((s, f) => s + f.default, 0);

  return (
    <section className="card panel" aria-labelledby="alloc-title">
      <div className="panel__header">
        <h2 id="alloc-title">Investment Allocation</h2>
        <span className="unit-note">Unit: million THB</span>
      </div>

      {config.groups.map((g, gi) => {
        const groupFields = config.inputs.filter((f) => f.group === g.id);
        return (
          <fieldset key={g.id} className={`group group--${gi}`}>
            <legend>{g.label}</legend>
            <div className="group__fields">
              {groupFields.map((f) => (
                <NumberField
                  key={f.id}
                  field={f}
                  text={texts[f.id]}
                  parsed={parsed[f.id]}
                  serverError={serverFieldErrors[f.id]}
                  disabled={disabled}
                  onChange={(t) => onChange(f.id, t)}
                />
              ))}
            </div>
          </fieldset>
        );
      })}

      <div className="total-row">
        <div>
          <div className="total-row__label">Total investment</div>
          <div className="total-row__base">Base case: {formatAmount(Math.round(baseTotal * 1e8) / 1e8)}</div>
        </div>
        <div className="total-row__value">
          {total.complete ? formatAmount(total.total) : '—'}
          <span className="total-row__unit">million THB</span>
        </div>
      </div>
      {!total.complete && <p className="field__error">Fix the highlighted fields to see the total.</p>}

      <p className="note">
        These amounts are scenario inputs to the SAM model. They are converted to baht and written to{' '}
        {config.inputs[0].sheet}!C6:C12 of a temporary copy of the workbook.
      </p>
    </section>
  );
}
