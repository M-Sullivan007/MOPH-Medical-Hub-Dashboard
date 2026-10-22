import type { ReactNode } from 'react';
import type { OutputDefinition } from '../types';

interface Props {
  def: OutputDefinition;
  variant: 'gdp' | 'total';
  value: ReactNode | null; // null = not calculated yet
  sub?: ReactNode;
  outdated: boolean;
  loading: boolean;
}

export function KpiCard({ def, variant, value, sub, outdated, loading }: Props) {
  const state = value === null ? 'empty' : outdated ? 'outdated' : 'current';
  return (
    <article className={`card kpi kpi--${variant} kpi--${state}${loading ? ' kpi--loading' : ''}`} aria-busy={loading}>
      <div className="kpi__head">
        <h2>{def.label}</h2>
      </div>
      <div className="kpi__value">{value ?? <span className="kpi__placeholder">ยังไม่ได้คำนวณ</span>}</div>
      {sub && value !== null && <div className="kpi__sub">{sub}</div>}
      {state === 'outdated' && <div><span className="tag tag--outdated">ผลลัพธ์ไม่เป็นปัจจุบัน: มีการปรับงบประมาณ</span></div>}
      <p className="kpi__def">{def.definition}</p>
    </article>
  );
}
