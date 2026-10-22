import { useCallback, useEffect, useState } from 'react';
import { hashFor, parseHash, type PageId } from '../lib/routes';

/** Current page from location.hash; browser back/forward work as expected. */
export function useHashRoute(): [PageId, (id: PageId) => void] {
  const [page, setPage] = useState<PageId>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onChange = () => setPage(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  // Each page starts at the top, like a normal page load.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);

  const navigate = useCallback((id: PageId) => {
    window.location.hash = hashFor(id);
  }, []);

  return [page, navigate];
}
