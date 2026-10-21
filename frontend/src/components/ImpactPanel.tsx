import { formatAmount, formatFixed, formatFractionAsPercent, formatTime } from '../lib/format';
import { isBaseCase } from '../lib/scenario';
import type { LastSuccess, Status } from '../hooks/useScenario';
import type { DashboardConfig } from '../types';
import { KpiCard } from './KpiCard';

interface Props {
  config: DashboardConfig;
  status: Status;
  error: string | null;
  lastSuccess: LastSuccess | null;
  outdated: boolean;
  canCalculate: boolean;
  resetNotice: boolean;
  onCalculate: () => void;
}

export function ImpactPanel({ config, status, error, lastSuccess, outdated, canCalculate, resetNotice, onCalculate }: Props) {
  const loading = status === 'loading';
  const r = lastSuccess?.response.results;
  const resultIsBase = lastSuccess ? isBaseCase(config.inputs, lastSuccess.inputs) : false;

  return (
    <section className="panel panel--impact" aria-labelledby="impact-title">
      <div className="card panel__intro">
        <div className="panel__header">
          <h2 id="impact-title">Economic Impact</h2>
          {lastSuccess && (
            <span className={`tag ${resultIsBase ? 'tag--base' : 'tag--scenario'}`}>
              Results: {resultIsBase ? 'Base case' : 'Modified scenario'}
            </span>
          )}
        </div>

        <button type="button" className="btn btn--primary btn--calc" onClick={onCalculate} disabled={!canCalculate || loading}>
          {loading ? (<><span className="spinner" aria-hidden="true" /> Calculating in Excel…</>) : 'Calculate Impact'}
        </button>

        <div className="status" role="status" aria-live="polite">
          {loading && <p className="status__msg">Excel is recalculating the SAM workbook. This usually takes 5–10 seconds.</p>}
          {!loading && !canCalculate && <p className="status__msg status__msg--warn">Fix invalid inputs before calculating.</p>}
          {!loading && canCalculate && resetNotice && (
            <p className="status__msg">
              Inputs reset to the base case.{' '}
              {outdated || !lastSuccess ? 'Click Calculate Impact to update the results.' : 'The results shown are already for the base case.'}
            </p>
          )}
          {!loading && canCalculate && !resetNotice && !lastSuccess && status !== 'error' && (
            <p className="status__msg">Click Calculate Impact to run the SAM model.</p>
          )}
          {status === 'error' && error && <p className="status__msg status__msg--error">Calculation failed: {error}</p>}
        </div>
      </div>

      <div className="kpis">
        <KpiCard
          def={config.outputs.gdpChange}
          value={r ? formatFractionAsPercent(r.gdpChange.value, 4) : null}
          sub={r ? <>Workbook value {r.gdpChange.value.toPrecision(8)} ({config.outputs.gdpChange.workbookHeader})</> : null}
          outdated={outdated}
          loading={loading}
        />
        <KpiCard
          def={config.outputs.totalImpact}
          value={r ? (<>{formatFixed(r.totalImpact.value / 1e6, 2)} <span className="kpi__unit">million THB</span></>) : null}
          sub={r ? <>{formatAmount(Math.round(r.totalImpact.value))} baht (workbook unit)</> : null}
          outdated={outdated}
          loading={loading}
        />
      </div>

      {lastSuccess && (
        <p className="calc-meta">
          Last successful calculation: {formatTime(lastSuccess.response.calculatedAt)} · {lastSuccess.response.engine} ·{' '}
          {lastSuccess.response.workbook} (sha256 {lastSuccess.response.workbookSha256.slice(0, 8)})
        </p>
      )}
    </section>
  );
}
