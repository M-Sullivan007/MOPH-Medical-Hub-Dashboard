import { COVER_INTRO } from '../content/introduction';
import { HUB_ICONS, Sparkle } from '../components/icons';
import type { PageId } from '../lib/routes';

const HUB_BADGES = [
  { id: 'service', label: 'บริการสุขภาพ' },
  { id: 'rnd', label: 'วิจัยและพัฒนา' },
  { id: 'product', label: 'ผลิตภัณฑ์และการผลิต' },
];

/** Angled green ribbons with a gold edge, anchored to the corners (1920×1080 frame, cropped to fit). */
function CornerArt() {
  return (
    <svg className="cover__art" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="cv-tl" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#3F8A7F" stopOpacity=".85" />
          <stop offset="1" stopColor="#1F5C52" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cv-hl" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cv-br" x1="1" y1="1" x2="0.6" y2="0">
          <stop offset="0" stopColor="#1F5C52" stopOpacity=".55" />
          <stop offset="1" stopColor="#1F5C52" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* top-left: soft green band */}
      <polygon points="0,0 150,0 0,430" fill="url(#cv-tl)" />
      {/* bottom-left: layered deep-green bands, a gold edge and a light highlight */}
      <polygon points="0,560 0,1080 400,1080" fill="#1F5C52" opacity=".78" />
      <polygon points="0,700 0,1080 312,1080" fill="#C1AA62" />
      <polygon points="0,720 0,1080 300,1080" fill="#1F5C52" />
      <polygon points="0,610 0,840 150,1080 260,1080" fill="url(#cv-hl)" />
      {/* top-right: green corner, deep-green ribbon with a gold edge, highlight */}
      <polygon points="1920,0 1600,0 1920,520" fill="#3F8A7F" />
      <polygon points="1478,0 1490,0 1920,690 1920,710" fill="#C1AA62" />
      <polygon points="1490,0 1580,0 1920,560 1920,690" fill="#1F5C52" opacity=".82" />
      <polygon points="1440,0 1640,0 1920,450 1920,330" fill="url(#cv-hl)" />
      {/* bottom-right: faint green sliver */}
      <polygon points="1920,700 1920,1080 1760,1080" fill="url(#cv-br)" />
    </svg>
  );
}

export function CoverPage({ onNavigate }: { onNavigate: (id: PageId) => void }) {
  return (
    <main className="cover">
      <span className="cover__dots" aria-hidden="true" />
      <CornerArt />
      <div className="cover__col">
        <div className="cover__hubs anim d1" aria-label="สามศูนย์กลางของนโยบาย">
          {HUB_BADGES.map((h) => {
            const Icon = HUB_ICONS[h.id];
            return (
              <div key={h.id} className={`hub-badge hub--${h.id}`}>
                <span className="hub-badge__icon" style={{ color: 'var(--hub)' }}><Icon /></span>
                {h.label}
              </div>
            );
          })}
        </div>
        <p className="cover__kicker anim d2">Medical Investment Hub</p>
        <span className="cover__divider anim d3"><Sparkle /></span>
        <h1 className="cover__title anim d4">
          <span className="nowrap-lg">การพัฒนาประเทศไทยสู่</span>{' '}
          <span className="nowrap-lg">ศูนย์กลางสุขภาพนานาชาติ</span>
        </h1>
        <p className="cover__subtitle anim d5">การวิเคราะห์การจัดสรรงบประมาณการลงทุนและผลกระทบทางเศรษฐกิจด้วยแบบจำลอง SAM</p>
        <p className="cover__intro anim d6">{COVER_INTRO}</p>
        <div className="cover__actions anim d7">
          <button type="button" className="btn btn--primary btn--lg" onClick={() => onNavigate('introduction')}>
            เริ่มต้นใช้งาน
          </button>
        </div>
      </div>
    </main>
  );
}
