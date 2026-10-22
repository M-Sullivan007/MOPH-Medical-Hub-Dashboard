import { useMemo } from 'react';
import { ENGINE } from '../api/client';
import { HUBS } from '../content/introduction';
import { HUB_ICONS } from '../components/icons';
import { KpiCard } from '../components/KpiCard';
import { FooterNav } from '../components/layout/PageParts';
import { NumberField } from '../components/NumberField';
import type { Scenario } from '../hooks/useScenario';
import { formatAmount, formatFixed, formatFractionAsPercent, formatTime } from '../lib/format';
import type { PageId } from '../lib/routes';
import { hubBudgetStatus, hubSubtotals, isBaseCase } from '../lib/scenario';
import type { DashboardConfig } from '../types';

interface Props {
  config: DashboardConfig;
  s: Scenario;
  onCalculate: () => void;
  onNavigate: (id: PageId) => void;
}

const round8 = (n: number) => Math.round(n * 1e8) / 1e8;

/** Investment inputs and the two SAM results on one page: results on top, inputs and Calculate below. */
export function DashboardPage({ config, s, onCalculate, onNavigate }: Props) {
  const loading = s.status === 'loading';
  const last = s.lastSuccess;
  const r = last?.response.results;
  const resultIsBase = last ? isBaseCase(config.inputs, last.inputs) : false;
  const baseTotal = round8(config.inputs.reduce((sum, f) => sum + f.default, 0));
  const hubs = useMemo(() => hubSubtotals(config.inputs, config.groups, s.parsed), [config, s.parsed]);
  const delta = round8(s.total.total - baseTotal);
  const resultsCurrent = last !== null && !s.outdated;

  // Budgets are set per hub (content/introduction.ts); a hub with an invalid field has no status.
  const budgetOf = (id: string) => HUBS.find((h) => h.id === id)?.budget;
  const hubStatus = (id: string) => {
    const budget = budgetOf(id);
    return hubs[id].complete && budget !== undefined ? hubBudgetStatus(hubs[id].total, budget) : null;
  };
  const overHubs = config.groups.filter((g) => hubStatus(g.id)?.over);

  return (
    <main className="page page-enter">
      <section className="card card--accent">
        <p className="section-label">การลงทุนและผลกระทบทางเศรษฐกิจ</p>
        <div className="card__title-row">
          <h1 className="card__title">วิเคราะห์ผลกระทบ</h1>
          <span className={`tag ${s.inputsAreBase ? 'tag--base' : 'tag--scenario'}`}>
            {s.inputsAreBase ? 'กรณีฐาน' : 'ฉากทัศน์ที่ปรับแล้ว'}
          </span>
        </div>
        <p className="card__lead">
          กรอกงบประมาณการลงทุนของแต่ละรายการภายใต้ Medical Investment Hub ทั้ง 7 รายการ หน่วยเป็นล้านบาท
          แล้วกด “คำนวณผลกระทบ” ระบบจะคำนวณตามสูตรของแบบจำลอง SAM โดยไม่แก้ไขแบบจำลองต้นฉบับ
          ตัวชี้วัดทั้ง 2 รายการแสดงผลกระทบต่อระบบเศรษฐกิจโดยรวมในรูปผลของตัวทวีคูณ ณ ปีฐาน
          ไม่ใช่การพยากรณ์ และไม่มีมิติด้านเวลา
        </p>
        <div className="status-row" role="status" aria-live="polite">
          {last && (
            <span className={`tag ${resultIsBase ? 'tag--base' : 'tag--scenario'}`}>
              ผลลัพธ์: {resultIsBase ? 'กรณีฐาน' : 'ฉากทัศน์ที่ปรับแล้ว'}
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

      <div className="kpis dash-kpis">
        <KpiCard
          variant="gdp"
          def={config.outputs.gdpChange}
          value={r ? formatFractionAsPercent(r.gdpChange.value, 4) : null}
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
                <div className="total__base">
                  กรณีฐาน {formatAmount(baseTotal)}
                  {s.total.complete && delta !== 0 && (
                    <> · <span className="total__delta">{delta > 0 ? '+' : '−'}{formatAmount(Math.abs(delta))}</span></>
                  )}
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
              <button type="button" className="btn btn--primary btn--lg btn--block" onClick={onCalculate} disabled={!s.values || loading}>
                {loading ? (<><span className="spinner" aria-hidden="true" /> กำลังคำนวณ…</>) : 'คำนวณผลกระทบ'}
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={s.reset} disabled={loading || s.inputsAreBase}>
                คืนค่าเริ่มต้น
              </button>
            </div>

            <div role="status" aria-live="polite" className="stack" style={{ gap: 8 }}>
              {loading && ENGINE === 'excel' && (
                <p className="status-msg status-msg--info">
                  กำลังคำนวณด้วยแบบจำลอง SAM โดยปกติใช้เวลาประมาณ 5–10 วินาที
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
                  {last ? ' ค่าที่แสดงด้านบนมาจากการคำนวณครั้งล่าสุดที่สำเร็จ' : ''}
                </p>
              )}
              {!loading && s.values && s.resetNotice && (
                <p className="status-msg">
                  คืนค่างบประมาณเป็นกรณีฐานแล้ว{' '}
                  {resultsCurrent ? 'ผลลัพธ์ปัจจุบันเป็นของกรณีฐานอยู่แล้ว' : 'กด “คำนวณผลกระทบ” เพื่อปรับปรุงผลลัพธ์'}
                </p>
              )}
              {!loading && s.values && s.status !== 'error' && !s.resetNotice && (
                resultsCurrent ? (
                  <p className="status-msg status-msg--ok">ผลกระทบด้านบนเป็นปัจจุบันสำหรับงบประมาณชุดนี้</p>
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

      <FooterNav prev={{ to: 'introduction' }} next={{ to: 'cover', label: 'กลับหน้าแรก' }} onNavigate={onNavigate} />
    </main>
  );
}
