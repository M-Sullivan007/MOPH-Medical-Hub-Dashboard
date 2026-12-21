import { useMemo } from 'react';
import { ENGINE } from '../api/client';
import { HUBS } from '../content/introduction';
import { HUB_ICONS } from '../components/icons';
import { KpiCard } from '../components/KpiCard';
import { FooterNav } from '../components/layout/PageParts';
import { NumberField } from '../components/NumberField';
import { allocate, allocationProblems, reconcile } from '../lib/allocation';
import type { Scenario } from '../hooks/useScenario';
import { formatAmount, formatFixed, formatFractionAsPercent, formatTime } from '../lib/format';
import type { PageId } from '../lib/routes';
import { hubBudgetStatus, hubSubtotals, isBaseCase } from '../lib/scenario';
import type { DashboardConfig } from '../types';


interface Props {
  config: DashboardConfig;
  s: Scenario;
  yearlyBusy: boolean; // a yearly calculation is running: Calculate waits for it
  onCalculate: () => void;
  onNavigate: (id: PageId) => void;
}

// The defaults are the R&D-led reference case since 2026-12-02 (formerly called "กรณีฐาน").
const BASE_LABEL = 'กรณีอ้างอิง (R&D-led)';

/** Investment inputs and the two SAM results on one page: inputs and Calculate on top, results below. */
export function DashboardPage({ config, s, yearlyBusy, onCalculate, onNavigate }: Props) {
  const loading = s.status === 'loading';
  const last = s.lastSuccess;
  const r = last?.response.results;
  const resultIsBase = last ? isBaseCase(config.inputs, last.inputs) : false;
  const hubs = useMemo(() => hubSubtotals(config.inputs, config.groups, s.parsed), [config, s.parsed]);
  const resultsCurrent = last !== null && !s.outdated;

  // Budgets are set per hub (content/introduction.ts); a hub with an invalid field has no status.
  const budgetOf = (id: string) => HUBS.find((h) => h.id === id)?.budget;
  const hubStatus = (id: string) => {
    const budget = budgetOf(id);
    return hubs[id].complete && budget !== undefined ? hubBudgetStatus(hubs[id].total, budget) : null;
  };
  const overHubs = config.groups.filter((g) => hubStatus(g.id)?.over);

  // Sector split of the hub budgets on screen (million THB). Intermediate inputs, not results.
  const allocationErrors = useMemo(
    () => allocationProblems(config.inputs.map((f) => f.id), config.allocations), [config]);
  const budgets = useMemo(() => Object.fromEntries(config.inputs.map((f) => {
    const p = s.parsed[f.id];
    return [f.id, p && p.ok ? p.value : Number.NaN];
  })), [config, s.parsed]);
  const allocated = useMemo(() => allocate(budgets, config.allocations), [budgets, config]);

  return (
    <main className="page page-enter">
      <section className="card card--accent">
        <p className="section-label">การลงทุนและผลกระทบทางเศรษฐกิจ</p>
        <div className="card__title-row">
          <h1 className="card__title">วิเคราะห์ผลกระทบ</h1>
          <span className={`tag ${s.inputsAreBase ? 'tag--base' : 'tag--scenario'}`}>
            {s.inputsAreBase ? BASE_LABEL : 'ฉากทัศน์ที่ปรับแล้ว'}
          </span>
        </div>
        <p className="card__lead">
          กรอกงบลงทุนของแต่ละศูนย์กลาง (Hub) ทั้ง 3 ศูนย์กลาง หน่วยเป็นล้านบาท ระบบจะจัดสรรงบของแต่ละศูนย์กลาง
          เข้าสาขาการผลิตตามสัดส่วนคงที่โดยอัตโนมัติ แล้วกด “คำนวณผลกระทบ” ระบบจะคำนวณตามสูตรของแบบจำลอง SAM
          โดยไม่แก้ไขแบบจำลองต้นฉบับ
          ตัวชี้วัดทั้ง 2 รายการแสดงผลกระทบต่อระบบเศรษฐกิจโดยรวมในรูปผลของตัวทวีคูณ ณ ปีฐาน
          ไม่ใช่การพยากรณ์ และไม่มีมิติด้านเวลา
        </p>
        <div className="status-row" role="status" aria-live="polite">
          {last && (
            <span className={`tag ${resultIsBase ? 'tag--base' : 'tag--scenario'}`}>
              ผลลัพธ์: {resultIsBase ? BASE_LABEL : 'ฉากทัศน์ที่ปรับแล้ว'}
            </span>
          )}
          {loading ? <span className="tag"><span className="spinner spinner--dark" aria-hidden="true" /> กำลังคำนวณ</span>
            : s.status === 'error' ? <span className="tag tag--outdated">การคำนวณครั้งล่าสุดล้มเหลว</span>
            : !last ? <span className="tag">ยังไม่ได้คำนวณ</span>
            : s.outdated ? <span className="tag tag--outdated">ไม่เป็นปัจจุบัน</span>
            : <span className="tag tag--current">เป็นปัจจุบัน</span>}
          {last && <span className="status-row__meta">คำนวณเมื่อ {formatTime(last.response.calculatedAt)}</span>}
        </div>
      </section>

      <div className="input-layout">
        <div className="stack">
          {config.groups.map((g) => {
            const Icon = HUB_ICONS[g.id];
            const sub = hubs[g.id];
            const budget = budgetOf(g.id);
            const status = hubStatus(g.id);
            const groupFields = config.inputs.filter((f) => f.group === g.id);
            return (
              <section key={g.id} className={`card hub-panel hub--${g.id}`} aria-labelledby={`hub-${g.id}`}>
                <div className="hub-panel__head">
                  <div className="hub-panel__name">
                    <span className="hub-panel__icon" style={{ color: 'var(--hub)' }}>{Icon && <Icon />}</span>
                    <div>
                      <div className="hub-panel__code">{g.code}</div>
                      <h2 id={`hub-${g.id}`}>{g.label}</h2>
                    </div>
                  </div>
                  <div className="hub-panel__sub">
                    <b className="num">{sub.complete ? formatAmount(sub.total) : '—'}</b>
                    <span>รวม (ล้านบาท){budget !== undefined && <> · งบประมาณศูนย์กลาง {formatAmount(budget)}</>}</span>
                    {status && (
                      <div className={`tag ${status.over ? 'tag--outdated' : 'tag--current'} hub-panel__budget`}>
                        {status.over
                          ? `เกินงบประมาณศูนย์กลาง ${formatAmount(status.amount)} ล้านบาท`
                          : `ไม่เกินงบประมาณ · คงเหลือ ${formatAmount(status.amount)} ล้านบาท`}
                      </div>
                    )}
                  </div>
                </div>
                <div className="fields">
                  {groupFields.map((f) => (
                    <NumberField
                      key={f.id}
                      field={f}
                      text={s.texts[f.id]}
                      parsed={s.parsed[f.id]}
                      serverError={s.serverFieldErrors[f.id]}
                      disabled={loading}
                      onChange={(t) => s.setText(f.id, t)}
                    />
                  ))}
                </div>
                <details className="alloc">
                  <summary>
                    การจัดสรรเข้าสาขาการผลิต (คำนวณอัตโนมัติ) · ค่าระหว่างกลางที่ส่งเข้าแบบจำลอง ไม่ใช่ผลกระทบ
                  </summary>
                  <AllocationTable
                    hub={g.id}
                    budget={budgets[g.id]}
                    rows={allocated.filter((a) => a.hub === g.id)}
                    configError={allocationErrors.length > 0}
                  />
                </details>
              </section>
            );
          })}
        </div>

        <aside className="summary" aria-label="สรุปฉากทัศน์และการคำนวณ">
          <section className="card stack">
            <div>
              <p className="section-label">งบประมาณการลงทุนรวม</p>
              <div className="total">
                <div className="total__value">
                  {s.total.complete ? formatAmount(s.total.total) : '—'}
                  <span className="total__unit">ล้านบาท</span>
                </div>
              </div>
            </div>

            <div className="shares" aria-label="สัดส่วนงบประมาณตามศูนย์กลาง">
              {config.groups.map((g) => {
                const sub = hubs[g.id];
                const share = s.total.complete && s.total.total > 0 ? (sub.total / s.total.total) * 100 : 0;
                return (
                  <div key={g.id} className={`hub--${g.id}`}>
                    <div className="share__row">
                      <span>{g.code}</span>
                      <b>{s.total.complete ? `${formatFixed(share, 1)}%` : '—'}</b>
                    </div>
                    <div className="share__track"><div className="share__bar" style={{ width: `${share}%` }} /></div>
                  </div>
                );
              })}
            </div>

            <hr className="divider" />

            <div className="actions">
              <button type="button" className="btn btn--primary btn--lg btn--block" onClick={onCalculate} disabled={!s.values || loading || yearlyBusy}>
                {loading ? (<><span className="spinner" aria-hidden="true" /> กำลังคำนวณ…</>) : 'คำนวณผลกระทบ'}
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={s.reset} disabled={loading || s.inputsAreBase}>
                คืนค่าเริ่มต้น
              </button>
            </div>

            <div role="status" aria-live="polite" className="stack" style={{ gap: 8 }}>
              {yearlyBusy && (
                <p className="status-msg status-msg--info">กำลังคำนวณผลกระทบรายปี กรุณารอให้เสร็จก่อนคำนวณใหม่</p>
              )}
              {loading && ENGINE === 'excel' && (
                <p className="status-msg status-msg--info">
                  กำลังคำนวณด้วยแบบจำลอง SAM โดยปกติใช้เวลาประมาณ 5–10 วินาที
                </p>
              )}
              {allocationErrors.length > 0 && (
                <p className="status-msg status-msg--error">
                  การตั้งค่าสัดส่วนการจัดสรรไม่ถูกต้อง จึงไม่สามารถคำนวณได้: {allocationErrors.join('; ')}
                </p>
              )}
              {overHubs.length > 0 && (
                <p className="status-msg status-msg--warn">
                  งบประมาณเกินระดับศูนย์กลาง:{' '}
                  {overHubs.map((g) => `${g.code} ${formatAmount(hubStatus(g.id)!.amount)} ล้านบาท`).join(', ')}
                  {' '}ยังสามารถคำนวณผลกระทบได้
                </p>
              )}
              {!loading && !s.values && (
                <p className="status-msg status-msg--warn">กรุณาแก้ไขช่องที่มีข้อผิดพลาดก่อนคำนวณ</p>
              )}
              {!loading && s.status === 'error' && s.error && (
                <p className="status-msg status-msg--error">
                  การคำนวณล้มเหลว: {s.error}
                  {last ? ' ค่าที่แสดงด้านล่างมาจากการคำนวณครั้งล่าสุดที่สำเร็จ' : ''}
                </p>
              )}
              {!loading && s.values && s.resetNotice && (
                <p className="status-msg">
                  คืนค่างบประมาณเป็น{BASE_LABEL}แล้ว{' '}
                  {resultsCurrent ? 'ผลลัพธ์ปัจจุบันเป็นของกรณีอ้างอิงอยู่แล้ว' : 'กด “คำนวณผลกระทบ” เพื่อปรับปรุงผลลัพธ์'}
                </p>
              )}
              {!loading && s.values && s.status !== 'error' && !s.resetNotice && (
                resultsCurrent ? (
                  <p className="status-msg status-msg--ok">ผลกระทบด้านล่างเป็นปัจจุบันสำหรับงบประมาณชุดนี้</p>
                ) : last ? (
                  <p className="status-msg status-msg--warn">
                    มีการปรับงบประมาณหลังการคำนวณครั้งล่าสุด ผลลัพธ์จึงไม่เป็นปัจจุบัน กด “คำนวณผลกระทบ” เพื่อปรับปรุง
                  </p>
                ) : (
                  <p className="status-msg">ยังไม่มีการคำนวณ กด “คำนวณผลกระทบ” เพื่อประมวลผลด้วยแบบจำลอง SAM</p>
                )
              )}
            </div>
          </section>
        </aside>
      </div>

      <div className="kpis dash-kpis">
        <KpiCard
          variant="gdp"
          def={config.outputs.gdpChange}
          value={r ? formatFractionAsPercent(r.gdpChange.value, 3) : null}
          sub={r ? <>ของมูลค่าเพิ่มในปีฐานของแบบจำลอง SAM</> : null}
          outdated={s.outdated}
          loading={loading}
        />
        <KpiCard
          variant="total"
          def={config.outputs.totalImpact}
          value={r ? (<>{formatFixed(r.totalImpact.value / 1e6, 2)}<span className="kpi__unit">ล้านบาท</span></>) : null}
          sub={r ? <>เท่ากับ {formatAmount(Math.round(r.totalImpact.value))} บาท</> : null}
          outdated={s.outdated}
          loading={loading}
        />
      </div>

      <section className="card next-step" aria-labelledby="next-step-title">
        <div>
          <p className="section-label">ขั้นต่อไป</p>
          <h2 id="next-step-title" className="next-step__title">วิเคราะห์ผลกระทบรายปี (ปีที่ 1–3)</h2>
          <p className="muted small">
            แบ่งงบประมาณของแต่ละศูนย์กลางที่คำนวณแล้วด้านบนออกเป็น 3 ปี แล้วคำนวณผลกระทบของงบลงทุนแต่ละปีแยกกัน
            {!resultsCurrent && ' · ต้องคำนวณผลกระทบระดับโครงการให้เป็นปัจจุบันก่อน'}
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => onNavigate('yearly')} disabled={!resultsCurrent || loading}>
          วิเคราะห์ผลกระทบรายปี <span className="btn__arrow" aria-hidden="true">→</span>
        </button>
      </section>

      <FooterNav prev={{ to: 'introduction' }} next={{ to: 'cover', label: 'กลับหน้าแรก' }} onNavigate={onNavigate} />
    </main>
  );
}

interface AllocationTableProps {
  hub: string;
  budget: number; // NaN while the hub input is invalid
  rows: ReturnType<typeof allocate>;
  configError: boolean;
}

/** Read-only split of one hub budget: sector, fixed ratio, amount, total and reconciliation. */
function AllocationTable({ hub, budget, rows, configError }: AllocationTableProps) {
  const valid = Number.isFinite(budget);
  const { total, ok } = valid ? reconcile(rows, hub, budget) : { total: Number.NaN, ok: false };
  const ratioSum = rows.reduce((sum, r) => sum + r.ratio, 0);
  const amount = (v: number) => (valid ? formatFixed(v, 2) : '—');
  return (
    <div className="alloc__body">
      <div className="table-scroll">
        <table className="alloc__table">
          <thead>
            <tr><th>สาขา</th><th>ชื่อสาขาการผลิต</th><th className="num">สัดส่วน</th><th className="num">จัดสรร (ล้านบาท)</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sector}>
                <td>SEC{r.sector}</td>
                <td>{r.sectorName}</td>
                <td className="num">{formatFixed(r.ratio * 100, 1)}%</td>
                <td className="num">{amount(r.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={2}>รวม</td><td className="num">{formatFixed(ratioSum * 100, 1)}%</td><td className="num">{amount(total)}</td></tr>
          </tfoot>
        </table>
      </div>
      <div className="alloc__status">
        {configError ? <span className="tag tag--outdated">การตั้งค่าสัดส่วนไม่ถูกต้อง</span>
          : !valid ? <span className="tag">กรอกงบลงทุนให้ถูกต้องเพื่อดูการจัดสรร</span>
          : ok ? <span className="tag tag--current">ยอดจัดสรรรวมตรงกับงบลงทุน {formatAmount(budget)} ล้านบาท</span>
          : <span className="tag tag--outdated">ยอดจัดสรรรวมไม่ตรงกับงบลงทุน</span>}
      </div>
    </div>
  );
}
