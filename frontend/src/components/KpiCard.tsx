import type { ReactNode } from 'react';
import type { OutputDefinition } from '../types';

interface Props {
  def: OutputDefinition;
  value: ReactNode | null; // null = not calculated yet
  sub?: ReactNode;
  outdated: boolean;
  loading: boolean;
}

export function KpiCard({ def, value, sub, outdated, loading }: Props) {
  const state = value === null ? 'empty' : outdated ? 'outdated' : 'current';
  return (
    <article className={`card kpi kpi--${state}${loading ? ' kpi--loading' : ''}`} aria-busy={loading}>
      <div className="kpi__head">
        <h3>{def.label}</h3>
        <span className="kpi__cell">{def.sheet}!{def.cell}</span>
      </div>
      <div className="kpi__value">{value ?? <span className="kpi__placeholder">Not calculated</span>}</div>
      {sub && value !== null && <div className="kpi__sub">{sub}</div>}
      {state === 'outdated' && <div className="tag tag--outdated">Outdated — inputs changed, recalculate</div>}
      <p className="kpi__def">{def.definition}</p>
    </article>
  );
}
