import { useEffect, useState } from 'react';

// Same width as the phone rules in styles/common.css.
const QUERY = '(max-width: 720px)';
const phoneQuery = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(QUERY) : null);

/** True while the screen is as narrow as a phone. */
export const useIsPhone = () => {
  const [isPhone, setIsPhone] = useState(() => !!phoneQuery()?.matches);
  useEffect(() => {
    const query = phoneQuery();
    if (!query) return undefined;
    const update = () => setIsPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return isPhone;
};
