import type { ReactNode } from 'react';
import { PAGES, type PageId } from '../../lib/routes';

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="page-header">
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}

interface FooterNavProps {
  prev?: { to: PageId; label?: string };
  next?: { to: PageId; label?: string };
  onNavigate: (id: PageId) => void;
}

const labelOf = (id: PageId) => PAGES.find((p) => p.id === id)!.label;

/** Back / Next pills at the bottom of a page. */
export function FooterNav({ prev, next, onNavigate }: FooterNavProps) {
  return (
    <nav className="footer-nav" aria-label="เลื่อนไปหน้าอื่น">
      {prev ? (
        <button type="button" className="btn btn--ghost" onClick={() => onNavigate(prev.to)}>
          <span className="btn__arrow" aria-hidden="true">←</span> {prev.label ?? labelOf(prev.to)}
        </button>
      ) : <span />}
      <span className="footer-nav__spacer" />
      {next && (
        <button type="button" className="btn btn--primary" onClick={() => onNavigate(next.to)}>
          {next.label ?? labelOf(next.to)} <span className="btn__arrow" aria-hidden="true">→</span>
        </button>
      )}
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      การพัฒนาประเทศไทยสู่ศูนย์กลางสุขภาพนานาชาติ · ระบบวิเคราะห์ผลกระทบทางเศรษฐกิจด้วยแบบจำลอง SAM (ต้นแบบ)
      ผลลัพธ์ทั้งหมดคำนวณจากแบบจำลอง SAM ของโครงการ เป็นผลของตัวทวีคูณ ณ ปีฐาน ไม่ใช่การพยากรณ์
    </footer>
  );
}
