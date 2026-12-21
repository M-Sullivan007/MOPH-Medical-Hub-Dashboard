import { useCallback, useEffect, useState } from 'react';
import { fetchConfig } from './api/client';
import { SiteFooter } from './components/layout/PageParts';
import { TopBar } from './components/layout/TopBar';
import { useHashRoute } from './hooks/useHashRoute';
import { useScenario } from './hooks/useScenario';
import { useYearly } from './hooks/useYearly';
import type { PageId } from './lib/routes';
import { CoverPage } from './pages/CoverPage';
import { DashboardPage } from './pages/DashboardPage';
import { IntroductionPage } from './pages/IntroductionPage';
import { YearlyPage } from './pages/YearlyPage';
import type { DashboardConfig } from './types';

export default function App() {
  const [page, navigate] = useHashRoute();
  const [config, setConfig] = useState<DashboardConfig | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoadError(null);
    fetchConfig().then(setConfig).catch((e: Error) => setLoadError(e.message));
  }, []);
  useEffect(load, [load]);

  // The cover and introduction work without the calculation server; the dashboard
  // page needs its config (field mapping, defaults, definitions).
  const shell = (body: JSX.Element, outdated = false) => (
    <>
      <TopBar page={page} onNavigate={navigate} resultsOutdated={outdated} />
      {body}
      <SiteFooter />
    </>
  );

  if (!config) {
    if (page === 'cover') return <CoverPage onNavigate={navigate} />;
    if (page === 'introduction') return shell(<IntroductionPage onNavigate={navigate} />);
    return shell(
      <main className="page center-state">
        {loadError ? (
          <section className="card stack" style={{ maxWidth: 560 }}>
            <p className="section-label">ระบบคำนวณไม่พร้อมใช้งาน</p>
            <h1 className="card__title">ไม่สามารถเชื่อมต่อระบบคำนวณแบบจำลอง SAM ได้</h1>
            <p className="muted">{loadError}</p>
            <div><button type="button" className="btn btn--primary" onClick={load}>ลองอีกครั้ง</button></div>
          </section>
        ) : (
          <p className="muted"><span className="spinner spinner--dark" aria-hidden="true" /> กำลังโหลด…</p>
        )}
      </main>,
    );
  }

  return <Dashboard config={config} page={page} navigate={navigate} shell={shell} />;
}

interface DashboardProps {
  config: DashboardConfig;
  page: PageId;
  navigate: (id: PageId) => void;
  shell: (body: JSX.Element, outdated?: boolean) => JSX.Element;
}

/** Holds the scenario and yearly states shared by every page, so navigation never resets them. */
function Dashboard({ config, page, navigate, shell }: DashboardProps) {
  const s = useScenario(config);
  const y = useYearly(s);
  const yearlyBusy = y.status === 'loading' || y.reference.status === 'loading';

  // The cover is rendered here too (not above), so visiting it keeps this state alive.
  if (page === 'cover') return <CoverPage onNavigate={navigate} />;

  const body = page === 'introduction'
    ? <IntroductionPage onNavigate={navigate} />
    : page === 'yearly'
      ? <YearlyPage config={config} s={s} y={y} onNavigate={navigate} />
      : (
        <DashboardPage
          config={config}
          s={s}
          yearlyBusy={yearlyBusy}
          onCalculate={() => { if (!yearlyBusy) void s.run(); }}
          onNavigate={navigate}
        />
      );

  return shell(body, s.outdated);
}
