import { useEffect } from 'react';
import { ENGINE } from '../api/client';
import { REFERENCE_CASE } from '../content/introduction';
import { FooterNav } from '../components/layout/PageParts';
import type { Scenario } from '../hooks/useScenario';
import type { Yearly } from '../hooks/useYearly';
import { formatFixed, formatFractionAsPercent, formatTime } from '../lib/format';
import type { PageId } from '../lib/routes';
import {
  bpToPercent, ENTERED_PER_HUB, percentKey, YEAR_INDEXES, type HubAllocation, type YearIndex,
} from '../lib/yearly';
import type { CalculationResponse, DashboardConfig, InputValues } from '../types';

interface Props {
  config: DashboardConfig;
  s: Scenario;
  y: Yearly;
  onNavigate: (id: PageId) => void;
}

const YEAR_CAPTION = 'ผลกระทบที่ประมาณการจากแบบจำลอง SAM ตามงบลงทุนที่จัดสรรในปีนั้น';
const mTHB = (v: number) => formatFixed(v, 2);
const impactM = (r: CalculationResponse) => r.results.totalImpact.value / 1e6;
const gdpPct = (r: CalculationResponse) => formatFractionAsPercent(r.results.gdpChange.value, 3);
const sumOf = (v: InputValues) => Object.values(v).reduce((a, b) => a + b, 0);
/** Removes binary noise so an exact match shows as 0, not −0.00000001. */
const clean = (v: number) => Math.round(v * 1e8) / 1e8;

/** Signed value with an arrow, so the meaning never depends on colour alone. */
type Tone = 'up' | 'down' | 'zero';
/** Higher / lower / equal at the shown precision (so a rounding-level difference reads as equal). */
function toneOf(value: number, digits: number): Tone {
  const shown = Number(formatFixed(Math.abs(clean(value)), digits).replace(/,/g, ''));
  return shown === 0 ? 'zero' : value > 0 ? 'up' : 'down';
}
const TONE_WORD: Record<Tone, string> = { up: 'สูงกว่ากรณีอ้างอิง', down: 'ต่ำกว่ากรณีอ้างอิง', zero: 'เท่ากับกรณีอ้างอิง' };

/** Signed value with an arrow, so the meaning never depends on colour alone. */
function Delta({ value, digits, unit = '', chip = false }: { value: number; digits: number; unit?: string; chip?: boolean }) {
  const shown = formatFixed(Math.abs(clean(value)), digits);
  const tone = toneOf(value, digits);
  const mark = tone === 'zero' ? '= ' : tone === 'up' ? '▲ +' : '▼ −';
  return <span className={`delta delta--${tone}${chip ? ' delta--chip' : ''}`}>{mark}{shown}{unit}</span>;
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 7.2v3.8M8 4.8v.2" strokeLinecap="round" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

function SectionHead({ label, title, sub, id }: { label: string; title: string; sub?: string; id: string }) {
  return (
    <div className="section-head">
      <p className="section-label">{label}</p>
      <h2 id={id} className="section-title">{title}</h2>
      {sub && <p className="section-sub">{sub}</p>}
    </div>
  );
}

/** Stage 2: split the Stage-1 hub budgets across Year 1–3 and show one SAM result per year. */
export function YearlyPage({ config, s, y, onNavigate }: Props) {
  const project = s.lastSuccess;
  const ready = y.basis !== null;
  // The reference case is calculated once, when this page is open with a current Stage-1 result.
  useEffect(() => { if (ready) y.loadReference(); });

  const back = (
    <button type="button" className="btn btn--ghost" onClick={() => onNavigate('dashboard')}>
      <span className="btn__arrow" aria-hidden="true">←</span> กลับไปหน้าวิเคราะห์ผลกระทบ
    </button>
  );

  return (
    <main className="page page-enter">
      <section className="card card--accent">
        <p className="section-label">ขั้นที่ 2 · ต่อจากผลกระทบระดับโครงการ</p>
        <div className="card__title-row">
          <h1 className="card__title">วิเคราะห์ผลกระทบรายปี</h1>
          {back}
        </div>
        <p className="card__lead">
          แบ่งงบของแต่ละศูนย์กลางออกเป็น 3 ปี โดยกรอก 2 ปี และให้ระบบคำนวณปีที่เหลืออัตโนมัติ
          จากนั้นระบบจะคำนวณผลกระทบด้วยแบบจำลอง SAM แยกทีละปี จากงบลงทุนของปีนั้นเท่านั้น
        </p>
        <p className="status-msg status-msg--info yearly-note">
          แบบจำลอง SAM ไม่ใช่แบบจำลองพลวัต ผลรายปีจึงเป็นผลของตัวทวีคูณ ณ ปีฐานของงบลงทุนในแต่ละปี
          ไม่ใช่การพยากรณ์ GDP และไม่นำร้อยละการเปลี่ยนแปลงของ GDP รายปีมารวมกันเป็นการเติบโตสะสม
        </p>
      </section>

      {!ready ? (
        <section className="card stack yearly-guard">
          <h2 className="section-title">
            {project ? 'ผลกระทบระดับโครงการไม่เป็นปัจจุบัน' : 'ยังไม่มีผลกระทบระดับโครงการ'}
          </h2>
          <p className="muted">
            {project
              ? 'มีการปรับงบประมาณหลังการคำนวณครั้งล่าสุด กรุณากลับไปกด “คำนวณผลกระทบ” ก่อน แล้วจึงวิเคราะห์รายปี ' +
                'ผลรายปีเดิม (ถ้ามี) จะไม่แสดงจนกว่าจะคำนวณใหม่'
              : 'กรุณากรอกงบประมาณและกด “คำนวณผลกระทบ” ที่หน้าวิเคราะห์ผลกระทบก่อน การวิเคราะห์รายปีใช้งบประมาณชุดที่คำนวณแล้ว'}
          </p>
          <div>{back}</div>
        </section>
      ) : (
        <>
          <AllocationSection config={config} y={y} basis={y.basis!} />
          {y.result && <YearResults config={config} y={y} />}
          <ProjectSummary config={config} basis={y.basis!} response={project!.response} />
          <ReferenceComparison config={config} basis={y.basis!} project={project!.response} y={y} />
        </>
      )}

      <FooterNav prev={{ to: 'dashboard' }} next={{ to: 'cover', label: 'กลับหน้าแรก' }} onNavigate={onNavigate} />
    </main>
  );
}

function AllocationSection({ config, y, basis }: { config: DashboardConfig; y: Yearly; basis: InputValues }) {
  const ev = y.evaluation!;
  const loading = y.status === 'loading';
  const total = sumOf(basis);
  const splits = ev.splits;
  const yearTotals = YEAR_INDEXES.map((i) => (splits ? Object.values(splits).reduce((a, sp) => a + sp.amounts[i], 0) : null));
  const invalidHubs = config.groups.filter((g) => !ev.hubs[g.id].split?.ok);
  const anyTyped = Object.values(y.texts).some((t) => t.trim() !== '');

  return (
    <section className="card stack yearly-section" aria-labelledby="alloc-title">
      <SectionHead
        id="alloc-title"
        label="การจัดสรรงบประมาณรายปี"
        title="สัดส่วนงบลงทุนของแต่ละศูนย์กลางในปีที่ 1–3"
        sub="กรอกร้อยละ 2 ปีใดก็ได้ของแต่ละศูนย์กลาง (0–100 ทศนิยมไม่เกิน 2 ตำแหน่ง) ระบบคำนวณปีที่เหลืออัตโนมัติ · ร้อยละคิดจากงบของศูนย์กลางนั้น · จำนวนเงินหน่วยล้านบาท"
      />
      <p className="yearly-scroll-hint">เลื่อนตารางไปทางขวาเพื่อดูปีที่ 2–3 →</p>
      <div className="table-scroll">
        <table className="data-table yearly-table">
          <thead>
            <tr>
              <th>ศูนย์กลาง</th>
              <th className="num">งบรวมทั้งโครงการ</th>
              {YEAR_INDEXES.map((i) => <th key={i} className="num">ปีที่ {i + 1}</th>)}
              <th className="num">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {config.groups.map((g) => (
              <HubRow key={g.id} hub={g.id} code={g.code} budget={basis[g.id]} a={ev.hubs[g.id]} y={y} disabled={loading} />
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>รวมทุกศูนย์กลาง</td>
              <td className="num">{mTHB(total)}</td>
              {yearTotals.map((v, i) => (
                <td key={i} className="num">
                  {v === null ? '—' : <>{mTHB(v)}<div className="cell-sub">{total > 0 ? `${formatFixed((v / total) * 100, 2)}% ของงบรวม` : ''}</div></>}
                </td>
              ))}
              <td className="num">{splits ? mTHB(yearTotals.reduce((a, b) => a! + b!, 0)!) : '—'}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="yearly-actions">
        <button type="button" className="btn btn--primary btn--lg" onClick={() => void y.run()} disabled={!splits || loading}>
          {loading ? (<><span className="spinner" aria-hidden="true" /> กำลังคำนวณ…</>) : 'คำนวณผลกระทบรายปี'}
        </button>
        <div role="status" aria-live="polite" className="stack" style={{ gap: 8, flex: 1 }}>
          {loading && ENGINE === 'excel' && (
            <p className="status-msg status-msg--info">กำลังคำนวณ 3 รอบ (ปีที่ 1–3) อาจใช้เวลาประมาณ 30 วินาที</p>
          )}
          {!loading && !splits && (
            <p className={`status-msg ${anyTyped ? 'status-msg--warn' : ''}`}>
              {anyTyped
                ? `กรุณากรอกให้ครบ 2 ปีและแก้ไขค่าที่ไม่ถูกต้องก่อนคำนวณ: ${invalidHubs.map((g) => g.code).join(', ')}`
                : 'กรอกสัดส่วน 2 ปีใดก็ได้ของทุกศูนย์กลาง ระบบจะคำนวณปีที่เหลือให้ แล้วกด “คำนวณผลกระทบรายปี”'}
            </p>
          )}
          {!loading && y.status === 'error' && y.error && (
            <p className="status-msg status-msg--error">การคำนวณรายปีล้มเหลว: {y.error} (ไม่มีการบันทึกผลบางส่วน)</p>
          )}
          {!loading && y.stale && (
            <p className="status-msg status-msg--warn">
              งบประมาณระดับโครงการหรือสัดส่วนรายปีเปลี่ยนไปหลังการคำนวณครั้งล่าสุด ผลรายปีเดิมจึงถูกซ่อน กรุณากด “คำนวณผลกระทบรายปี” อีกครั้ง
            </p>
          )}
          {!loading && y.result && y.status !== 'error' && (
            <p className="status-msg status-msg--ok">ผลรายปีด้านล่างเป็นปัจจุบันสำหรับงบประมาณและสัดส่วนชุดนี้</p>
          )}
        </div>
      </div>
    </section>
  );
}

interface HubRowProps { hub: string; code: string; budget: number; a: HubAllocation; y: Yearly; disabled: boolean }

function HubRow({ hub, code, budget, a, y, disabled }: HubRowProps) {
  const split = a.split && a.split.ok ? a.split.split : null;
  const rowError = a.split && !a.split.ok ? a.split.error : null;
  const missing = Math.max(0, ENTERED_PER_HUB - a.entered);

  const yearCell = (i: YearIndex) => {
    const amount = <div className="cell-amount">{split ? mTHB(split.amounts[i]) : '—'}</div>;
    if (i === a.auto) {
      return (
        <td key={i} className="num year-cell year-cell--auto">
          <span className="auto-pill"><LockIcon /> คำนวณอัตโนมัติ</span>
          <div className="auto-value" data-auto-year={i + 1}>{split ? `${formatFixed(bpToPercent(split.bp[i]), 2)}%` : '—'}</div>
          {amount}
          <div className="cell-sub">ล้างช่องที่กรอกเพื่อเปลี่ยนปี</div>
        </td>
      );
    }
    const key = percentKey(hub, (i + 1) as 1 | 2 | 3);
    const r = a.inputs[i];
    const showError = r !== null && !r.ok;
    return (
      <td key={i} className="num year-cell">
        <div className={`pct${showError ? ' pct--error' : r !== null ? ' pct--entered' : ''}`}>
          <div className="field__control">
            <input
              type="text"
              inputMode="decimal"
              aria-label={`${code} ปีที่ ${i + 1} (ร้อยละ)`}
              aria-invalid={showError}
              value={y.texts[key]}
              disabled={disabled}
              placeholder="0–100"
              onChange={(e) => y.setText(key, e.target.value)}
            />
            <span className="field__unit">%</span>
          </div>
          {showError && r && !r.ok && <div className="field__error">{r.error}</div>}
        </div>
        {r !== null ? amount : <div className="cell-amount cell-amount--empty">{a.auto === null ? 'ยังไม่ได้กรอก' : '—'}</div>}
      </td>
    );
  };

  return (
    <tr className={`hub--${hub}`}>
      <td><div className="yearly-hub"><span className="yearly-hub__dot" aria-hidden="true" /><b>{code}</b></div></td>
      <td className="num"><b>{mTHB(budget)}</b><div className="cell-sub">คงที่จากขั้นที่ 1</div></td>
      {YEAR_INDEXES.map(yearCell)}
      <td className="num status-cell">
        {rowError ? <span className="field__error">{rowError}</span>
          : split ? <span className="tag tag--current">100% · ตรงกับงบรวม</span>
          : missing > 0 ? <span className="tag">กรอกอีก {missing} ปี</span>
          : <span className="cell-sub">แก้ไขช่องที่ไม่ถูกต้อง</span>}
      </td>
    </tr>
  );
}

function YearResults({ config, y }: { config: DashboardConfig; y: Yearly }) {
  const res = y.result!;
  const years = res.years;
  const yearInv = YEAR_INDEXES.map((i) => Object.fromEntries(Object.values(res.splits).map((sp) => [sp.hub, sp.amounts[i]])));
  const gdpDef = config.outputs.gdpChange;
  const totDef = config.outputs.totalImpact;

  return (
    <section className="stack yearly-section" aria-labelledby="years-title">
      <SectionHead
        id="years-title"
        label="ผลกระทบรายปี"
        title="ผลกระทบทางเศรษฐกิจของงบลงทุนแต่ละปี"
        sub={`${YEAR_CAPTION} · แต่ละปีคำนวณแยกกัน · คำนวณเมื่อ ${formatTime(years[0].calculatedAt)}`}
      />

      <div className="year-grid">
        {YEAR_INDEXES.map((i) => (
          <article key={i} className="card year-card" aria-labelledby={`year-${i}`}>
            <div className="year-card__head">
              <h3 id={`year-${i}`} className="year-card__title">ปีที่ {i + 1}</h3>
              <span className="year-card__inv">งบลงทุน <b>{mTHB(sumOf(yearInv[i]))}</b> ล้านบาท</span>
            </div>
            <div className="year-card__metric year-card__metric--gdp">
              <span>{gdpDef.label}</span>
              <b>{gdpPct(years[i])}</b>
              <small>ของมูลค่าเพิ่มในปีฐานของแบบจำลอง SAM</small>
            </div>
            <div className="year-card__metric">
              <span>{totDef.label}</span>
              <b>{mTHB(impactM(years[i]))}<small> ล้านบาท</small></b>
            </div>
            <dl className="year-card__list">
              {config.groups.map((g) => (
                <div key={g.id} className={`year-card__row hub--${g.id}`}>
                  <dt><span className="yearly-hub__dot" aria-hidden="true" /> {g.code}</dt>
                  <dd>{mTHB(yearInv[i][g.id])}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>

    </section>
  );
}

function ProjectSummary({ config, basis, response }: { config: DashboardConfig; basis: InputValues; response: CalculationResponse }) {
  return (
    <section className="stack yearly-section" aria-labelledby="project-title">
      <SectionHead
        id="project-title"
        label="สรุประดับโครงการ (จากการคำนวณขั้นที่ 1)"
        title="ผลกระทบของงบประมาณทั้งโครงการ"
        sub={`คำนวณครั้งเดียวจากงบรวมทั้งโครงการ ไม่ใช่ผลรวมของผลรายปี · คำนวณเมื่อ ${formatTime(response.calculatedAt)}`}
      />
      <div className="headline-grid">
        <div className="card headline">
          <span className="headline__label">งบประมาณรวมทั้งโครงการ</span>
          <b className="headline__value">{mTHB(sumOf(basis))}</b>
          <span className="headline__unit">ล้านบาท</span>
        </div>
        <div className="card headline headline--gdp">
          <span className="headline__label">{config.outputs.gdpChange.label}</span>
          <b className="headline__value">{gdpPct(response)}</b>
          <span className="headline__unit">ของมูลค่าเพิ่มในปีฐานของแบบจำลอง SAM</span>
        </div>
        <div className="card headline">
          <span className="headline__label">{config.outputs.totalImpact.label}</span>
          <b className="headline__value">{mTHB(impactM(response))}</b>
          <span className="headline__unit">ล้านบาท</span>
        </div>
      </div>
    </section>
  );
}

interface ReferenceProps { config: DashboardConfig; basis: InputValues; project: CalculationResponse; y: Yearly }

function ReferenceComparison({ config, basis, project, y }: ReferenceProps) {
  const ref = REFERENCE_CASE.budgets as Record<string, number>;
  const refResult = y.reference.status === 'success' ? y.reference.response : null;
  const userTotal = sumOf(basis);
  const refTotal = sumOf(ref);
  const totalDiff = clean(userTotal - refTotal);
  const totalTone = toneOf(totalDiff, 2);
  const rows = [
    ...config.groups.map((g) => ({ key: g.id, label: g.code, user: basis[g.id], ref: ref[g.id] })),
    { key: 'total', label: 'งบประมาณรวมทั้งโครงการ', user: userTotal, ref: refTotal },
  ];
  const gdpDiff = refResult ? (project.results.gdpChange.value - refResult.results.gdpChange.value) * 100 : null;
  const impactDiff = refResult ? impactM(project) - impactM(refResult) : null;
  const resultTone = impactDiff === null ? 'zero' : toneOf(impactDiff, 2);

  return (
    <section className="card stack yearly-section compare" aria-labelledby="ref-title">
      <SectionHead
        id="ref-title"
        label="กรณีอ้างอิง"
        title="เปรียบเทียบกับกรณีอ้างอิง R&D-led"
        sub="เปรียบเทียบงบประมาณที่ผู้ใช้กำหนดกับกรณีอ้างอิงที่ลูกค้าเลือก"
      />

      <div className="cmp-cards">
        <div className="cmp-card cmp-card--user">
          <span className="cmp-card__label"><span className="cmp-swatch cmp-swatch--user" aria-hidden="true" />ฉากทัศน์ของผู้ใช้</span>
          <b className="cmp-card__value">{mTHB(userTotal)}</b>
          <span className="cmp-card__foot">งบรวมทั้งโครงการ · ล้านบาท · ปรับได้</span>
        </div>
        <div className="cmp-card cmp-card--ref">
          <span className="cmp-card__label">
            <span className="cmp-swatch cmp-swatch--ref" aria-hidden="true" />กรณีอ้างอิง R&D-led <LockIcon />
            <span className="cmp-badge">กรณีที่ลูกค้าเลือก</span>
          </span>
          <b className="cmp-card__value">{mTHB(refTotal)}</b>
          <span className="cmp-card__foot">งบรวมทั้งโครงการ · ล้านบาท · คงที่</span>
        </div>
        <div className={`cmp-card cmp-card--diff cmp-card--${totalTone}`}>
          <span className="cmp-card__label">ผลต่างงบรวม (ผู้ใช้ − อ้างอิง)</span>
          <b className="cmp-card__value"><Delta value={totalDiff} digits={2} /></b>
          <span className="cmp-card__foot">
            <strong>{TONE_WORD[totalTone]}</strong> · <Delta value={(totalDiff / refTotal) * 100} digits={1} unit="%" />
          </span>
        </div>
      </div>

      <div className="table-scroll">
        <table className="data-table cmp-table">
          <thead>
            <tr>
              <th>ศูนย์กลาง</th>
              <th className="num cmp-th--user">ฉากทัศน์ของผู้ใช้</th>
              <th className="num cmp-th--ref">กรณีอ้างอิง R&D-led</th>
              <th className="num cmp-th--diff">ผลต่าง</th>
              <th className="num cmp-th--diff">ผลต่าง (%)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const d = clean(r.user - r.ref);
              return (
                <tr key={r.key} className={r.key === 'total' ? 'cmp-row--total' : `hub--${r.key}`}>
                  <td>{r.key === 'total' ? r.label : <span className="yearly-hub"><span className="yearly-hub__dot" aria-hidden="true" />{r.label}</span>}</td>
                  <td className="num cmp-td--user">{mTHB(r.user)}</td>
                  <td className="num cmp-td--ref">{mTHB(r.ref)}</td>
                  <td className="num"><Delta value={d} digits={2} chip /></td>
                  <td className="num">{r.ref > 0 ? <Delta value={(d / r.ref) * 100} digits={1} unit="%" chip /> : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="table-note">หน่วยล้านบาท · ผลต่าง = ฉากทัศน์ของผู้ใช้ − กรณีอ้างอิง · ผลต่าง (%) = ผลต่าง ÷ งบกรณีอ้างอิง × 100</p>

      <div className="compare-results">
        <h3 className="compare-results__title">ผลกระทบระดับโครงการจากแบบจำลอง SAM <small className="compare-results__unit">ผลกระทบทางเศรษฐกิจรวม หน่วยล้านบาท</small></h3>
        <div className="cmp-cards">
          <div className="cmp-card cmp-card--user">
            <span className="cmp-card__label"><span className="cmp-swatch cmp-swatch--user" aria-hidden="true" />ฉากทัศน์ของผู้ใช้</span>
            <div className="cmp-metrics">
              <div><small>{config.outputs.gdpChange.label}</small><b>{gdpPct(project)}</b></div>
              <div><small>{config.outputs.totalImpact.label}</small><b>{mTHB(impactM(project))}</b></div>
            </div>
          </div>
          <div className="cmp-card cmp-card--ref">
            <span className="cmp-card__label"><span className="cmp-swatch cmp-swatch--ref" aria-hidden="true" />กรณีอ้างอิง R&D-led</span>
            <div className="cmp-metrics">
              <div><small>{config.outputs.gdpChange.label}</small><b>{refResult ? gdpPct(refResult) : '—'}</b></div>
              <div><small>{config.outputs.totalImpact.label}</small><b>{refResult ? mTHB(impactM(refResult)) : '—'}</b></div>
            </div>
          </div>
          <div className={`cmp-card cmp-card--diff cmp-card--${resultTone}`}>
            <span className="cmp-card__label">ผลต่าง (ผู้ใช้ − อ้างอิง)</span>
            <div className="cmp-metrics">
              <div><small>{config.outputs.gdpChange.label}</small><b>{gdpDiff === null ? '—' : <Delta value={gdpDiff} digits={3} unit=" จุด%" />}</b></div>
              <div><small>{config.outputs.totalImpact.label}</small><b>{impactDiff === null ? '—' : <Delta value={impactDiff} digits={2} />}</b></div>
            </div>
          </div>
        </div>
        {y.reference.status === 'loading' && <p className="status-msg status-msg--info">กำลังคำนวณผลของกรณีอ้างอิงด้วยแบบจำลอง SAM…</p>}
        {y.reference.status === 'error' && (
          <p className="status-msg status-msg--error">คำนวณผลของกรณีอ้างอิงไม่สำเร็จ: {y.reference.error} (ไม่แสดงค่าประมาณแทน)</p>
        )}
      </div>

      <div className="info-panel">
        <span className="info-panel__icon"><InfoIcon /></span>
        <ul>
          <li>R&D-led เป็นกรณีอ้างอิงคงที่ที่ลูกค้าเลือก · ฉากทัศน์ของผู้ใช้ปรับได้ที่หน้าวิเคราะห์ผลกระทบ</li>
          <li>ผลต่างคำนวณเทียบกับกรณีอ้างอิง · ผลของกรณีอ้างอิงคำนวณจริงด้วยแบบจำลอง SAM ชุดเดียวกัน</li>
          <li>เปรียบเทียบระดับโครงการเท่านั้น ยังไม่ได้กำหนดสัดส่วนรายปีของกรณีอ้างอิง</li>
        </ul>
      </div>
    </section>
  );
}
