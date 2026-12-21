import type { ReactNode } from 'react';
import {
  BACKGROUND, BACKGROUND_SOURCES, DASHBOARD_OBJECTIVE, HUBS, LIMITATIONS, METHOD_STEPS,
  POLICY_GOALS, PROJECT_OBJECTIVES, SOURCES,
} from '../content/introduction';
import { HUB_ICONS } from '../components/icons';
import { FooterNav, PageHeader } from '../components/layout/PageParts';
import { formatAmount } from '../lib/format';
import type { PageId } from '../lib/routes';

function Section({ num, title, wide, children }: { num: number; title: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`isec${wide ? ' isec--wide' : ''}`} aria-labelledby={`sec-${num}`}>
      <div className="isec__head">
        <div className="isec__letter">ส่วนที่ {num}</div>
        <h2 id={`sec-${num}`}>{title}</h2>
      </div>
      <div className="isec__body">{children}</div>
    </section>
  );
}

const Sources = ({ items }: { items: readonly string[] }) => (
  <p className="source-note"><strong>ที่มา:</strong> {items.join('; ')}</p>
);

export function IntroductionPage({ onNavigate }: { onNavigate: (id: PageId) => void }) {
  return (
    <main className="page page--prose page-enter">
      <PageHeader eyebrow="เกี่ยวกับโครงการ" title="ข้อมูลโครงการ">
        ความเป็นมาของนโยบาย Medical Investment Hub สามศูนย์กลางภายใต้นโยบาย
        และวิธีที่ระบบนี้ใช้ประเมินผลกระทบทางเศรษฐกิจของการจัดสรรงบประมาณการลงทุน
      </PageHeader>

      <Section num={1} title="ที่มาและความสำคัญ">
        {BACKGROUND.map((p) => <p key={p}>{p}</p>)}
        <Sources items={BACKGROUND_SOURCES} />
      </Section>

      <Section num={2} title="วัตถุประสงค์ของโครงการ">
        <div className="callout">
          <h3>วัตถุประสงค์ตามเอกสารโครงการ</h3>
          <ol className="timeline" style={{ marginTop: 8 }}>
            {PROJECT_OBJECTIVES.map((o) => <li key={o}>{o}</li>)}
          </ol>
          <Sources items={[SOURCES.inception, SOURCES.tor]} />
        </div>
        <div>
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>เป้าหมายระดับประเทศของ Medical Investment Hub</h3>
          <div className="goal-grid">
            {POLICY_GOALS.map((g) => (
              <div key={g.label} className="goal">
                <div className="goal__value">{g.value}</div>
                <div className="goal__label">{g.label}</div>
                <div className="goal__note">{g.note}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 8 }}><Sources items={[SOURCES.deck]} /></div>
        </div>
        <div className="callout callout--accent">
          <h3>บทบาทของระบบนี้</h3>
          {DASHBOARD_OBJECTIVE}
        </div>
      </Section>

      <Section num={3} title="สามศูนย์กลางของ Medical Investment Hub" wide>
        <p>
          Medical Investment Hub ประกอบด้วยสามเสาหลัก แต่ละการ์ดแสดงบทบาท งบประมาณการลงทุนของศูนย์กลาง
          และเป้าหมายตามข้อเสนอโครงการ
        </p>
        <div className="hub-grid">
          {HUBS.map((h) => {
            const Icon = HUB_ICONS[h.id];
            return (
              <article key={h.id} className={`hub-card hub--${h.id}`}>
                <div className="hub-card__top">
                  <span className="hub-card__icon" style={{ color: 'var(--hub)' }}><Icon /></span>
                  <div>
                    <div className="hub-card__code">เสาหลัก {h.code} · {h.nameEn}</div>
                    <h3>{h.name}</h3>
                  </div>
                </div>
                <p>{h.role}</p>
                <div className="hub-card__targets">
                  <div className="hub-card__target"><b>{formatAmount(h.budget)}</b><span>งบประมาณการลงทุน (ล้านบาท)</span></div>
                  <div className="hub-card__target"><b>{h.gdpTarget}</b><span>เป้าหมายผลกระทบ (ของ GDP)</span></div>
                </div>
                <div>
                  <h4>โครงการภายใต้นโยบาย</h4>
                  <ul>{h.initiatives.map((i) => <li key={i}>{i}</li>)}</ul>
                </div>
              </article>
            );
          })}
        </div>
        <Sources items={[SOURCES.deck, `งบประมาณการลงทุน: ${SOURCES.rndLed}`]} />
      </Section>

      <Section num={4} title="วิธีการวิเคราะห์ด้วยแบบจำลอง SAM">
        <p>
          บัญชีเมทริกซ์สังคม (Social Accounting Matrix: SAM) บันทึกกระแสการเงินทั้งหมดระหว่างผู้ผลิต แรงงาน ครัวเรือน
          ภาครัฐ และต่างประเทศในรอบหนึ่งปี แบบจำลองตัวทวีคูณที่สร้างจาก SAM ใช้ติดตามว่าการใช้จ่ายใหม่ในสาขาหนึ่ง
          ส่งผลต่อเนื่องไปทั่วทั้งระบบเศรษฐกิจอย่างไร
        </p>
        <div className="flow" aria-label="ขั้นตอนการคำนวณ">
          <div className="flow__node"><b>งบลงทุน 3 ศูนย์กลาง</b>ล้านบาท</div>
          <div className="flow__arrow" aria-hidden="true">→</div>
          <div className="flow__node"><b>จัดสรรเข้าสาขาการผลิต</b>ตามสัดส่วนคงที่ เป็นแรงกระตุ้นรายสาขา</div>
          <div className="flow__arrow" aria-hidden="true">→</div>
          <div className="flow__node"><b>คำนวณผลตัวทวีคูณ</b>(I − A)⁻¹ × แรงกระตุ้น</div>
          <div className="flow__arrow" aria-hidden="true">→</div>
          <div className="flow__node"><b>ผลลัพธ์ 2 ตัวชี้วัด</b>GDP และผลกระทบรวม</div>
        </div>
        <ol className="steps">
          {METHOD_STEPS.map((s, i) => (
            <li key={s.title} className="step">
              <span className="step__num">{i + 1}</span>
              <div><h3>{s.title}</h3><p>{s.body}</p></div>
            </li>
          ))}
        </ol>
        <Sources items={[SOURCES.workbook, SOURCES.proposal]} />
      </Section>

      <Section num={5} title="ขอบเขตและข้อจำกัดของแบบจำลอง">
        <ul className="timeline">
          {LIMITATIONS.map((l, i) => (
            <li key={l} style={{ ['--dotc' as string]: i === 1 ? 'var(--gold)' : 'var(--primary)' }}>{l}</li>
          ))}
        </ul>
      </Section>

      <FooterNav prev={{ to: 'cover' }} next={{ to: 'dashboard' }} onNavigate={onNavigate} />
    </main>
  );
}
