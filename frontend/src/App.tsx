import { useEffect, useState } from 'react';
import { fetchConfig } from './api/client';
import { ImpactPanel } from './components/ImpactPanel';
import { InvestmentPanel } from './components/InvestmentPanel';
import { useScenario } from './hooks/useScenario';
import type { DashboardConfig } from './types';

export default function App() {
  const [config, setConfig] = useState<DashboardConfig | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchConfig().then(setConfig).catch((e: Error) => setLoadError(e.message));
  }, []);

  if (loadError) {
    return (
      <div className="shell shell--center">
        <div className="card notice notice--error">
          <h2>Dashboard unavailable</h2>
          <p>{loadError}</p>
        </div>
      </div>
    );
  }
  if (!config) return <div className="shell shell--center"><span className="spinner spinner--dark" /> Loading…</div>;
  return <Dashboard config={config} />;
}

function Dashboard({ config }: { config: DashboardConfig }) {
  const s = useScenario(config);
  const loading = s.status === 'loading';

  return (
    <div className="shell">
      <header className="header">
        <div>
          <div className="header__eyebrow">
            <span className={`tag ${s.inputsAreBase ? 'tag--base' : 'tag--scenario'}`}>
              {s.inputsAreBase ? 'Base Case' : 'Scenario Analysis'}
            </span>
          </div>
          <h1>Thailand Medical Hub</h1>
          <p className="header__subtitle">SAM Investment Impact Dashboard</p>
        </div>
        <button type="button" className="btn btn--secondary" onClick={s.reset} disabled={loading}>
          Reset to Base Case
        </button>
      </header>

      <main className="layout">
        <InvestmentPanel
          config={config}
          texts={s.texts}
          parsed={s.parsed}
          serverFieldErrors={s.serverFieldErrors}
          total={s.total}
          disabled={loading}
          onChange={s.setText}
        />
        <ImpactPanel
          config={config}
          status={s.status}
          error={s.error}
          lastSuccess={s.lastSuccess}
          outdated={s.outdated}
          canCalculate={s.values !== null}
          resetNotice={s.resetNotice}
          onCalculate={s.run}
        />
      </main>

      <footer className="footer">
        <p>
          <strong>Calculation source:</strong> the existing SAM Excel model ({config.workbook}). Each calculation
          writes the seven inputs to a temporary copy of the workbook, recalculates it in Microsoft Excel, and reads{' '}
          Output!G62 and Output!C62. The original workbook is never modified, and no figures are computed outside Excel.
        </p>
        <p>
          <strong>Methodology:</strong> Social Accounting Matrix (SAM) multiplier model with 133 accounts;
          impact = (I − A)<sup>−1</sup> × final-demand shock, with Government, Rest of World and Capital accounts exogenous.
          Investment is treated as final demand in the sectors shown. The results are static, base-year SAM multiplier
          effects. They are not a GDP forecast and carry no time dimension.
        </p>
      </footer>
    </div>
  );
}
