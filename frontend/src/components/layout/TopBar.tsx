import { PAGES, type PageId } from '../../lib/routes';
import mophSeal from '../../assets/moph-seal.png';

interface Props {
  page: PageId;
  onNavigate: (id: PageId) => void;
  resultsOutdated: boolean;
}

/** Sticky green bar shown on every page except the cover. */
export function TopBar({ page, onNavigate, resultsOutdated }: Props) {
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <button type="button" className="wordmark" onClick={() => onNavigate('cover')} aria-label="กลับสู่หน้าแรก">
          {/* Official MOPH seal, unaltered, from the project's Inception report. */}
          <img src={mophSeal} alt="ตราสัญลักษณ์กระทรวงสาธารณสุข" className="wordmark__logo" width={36} height={36} />
          <span className="wordmark__full">ประเทศไทยสู่ศูนย์กลางสุขภาพนานาชาติ</span>
          <span className="wordmark__short">ศูนย์กลางสุขภาพนานาชาติ</span>
        </button>
        <nav className="segmented" aria-label="เมนูหลัก">
          {PAGES.filter((p) => p.id !== 'cover').map((p) => (
            <button
              key={p.id}
              type="button"
              className="segmented__item"
              aria-current={p.id === page ? 'page' : undefined}
              onClick={() => onNavigate(p.id)}
            >
              {p.label}
              {p.id === 'dashboard' && resultsOutdated && (
                <span className="segmented__dot" title="ผลลัพธ์ไม่เป็นปัจจุบัน" aria-label="(ผลลัพธ์ไม่เป็นปัจจุบัน)" />
              )}
            </button>
          ))}
        </nav>
        <span className="topbar__spacer" />
        <button type="button" className="btn btn--ondark topbar__back" onClick={() => onNavigate('cover')}>
          <span className="btn__arrow" aria-hidden="true">←</span> หน้าแรก
        </button>
      </div>
    </header>
  );
}
