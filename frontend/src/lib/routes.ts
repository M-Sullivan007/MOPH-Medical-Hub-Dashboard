// The four pages, in navigation order. Hash routing (#/dashboard) needs no server
// configuration and keeps working when backend/server.py serves the built app.

export type PageId = 'cover' | 'introduction' | 'dashboard' | 'yearly';

export const PAGES: { id: PageId; label: string; hash: string }[] = [
  { id: 'cover', label: 'หน้าแรก', hash: '#/' },
  { id: 'introduction', label: 'ข้อมูลโครงการ', hash: '#/introduction' },
  { id: 'dashboard', label: 'วิเคราะห์ผลกระทบ', hash: '#/dashboard' },
  // Stage 2 (2026-12-02): yearly split of the Stage-1 budgets; needs a current Stage-1 result.
  { id: 'yearly', label: 'ผลกระทบรายปี', hash: '#/yearly' },
];

// The former separate input and output pages now live on the dashboard, so old links still work.
const LEGACY: Record<string, PageId> = { input: 'dashboard', output: 'dashboard' };

/** Any unknown or empty hash falls back to the cover page. */
export function parseHash(hash: string): PageId {
  const path = hash.replace(/^#\/?/, '').split(/[?#]/)[0].replace(/\/+$/, '').toLowerCase();
  const page = PAGES.find((p) => p.id !== 'cover' && p.id === path);
  return page ? page.id : LEGACY[path] ?? 'cover';
}

export function hashFor(id: PageId): string {
  return PAGES.find((p) => p.id === id)!.hash;
}

/** Previous and next page in navigation order (null at either end). */
export function neighbours(id: PageId): { prev: PageId | null; next: PageId | null } {
  const i = PAGES.findIndex((p) => p.id === id);
  return { prev: i > 0 ? PAGES[i - 1].id : null, next: i < PAGES.length - 1 ? PAGES[i + 1].id : null };
}
