import { useEffect, useState } from 'react';

/** As long as `wcw-say` in window.css. */
const NOTICE_MS = 2200;
/** One short notice at a time. A later one gets its own full time. */
export function useNotice() {
  const [notice, setNotice] = useState<{ id: number; text: string }>();
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  const say = (text: string) =>
    setNotice((last) => ({ id: (last?.id ?? 0) + 1, text }));
  return { notice, say };
}
