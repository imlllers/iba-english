import { useEffect, useState } from "react";

export function usePersistentPageIndex(pages: { key: string }[], storageKey?: string) {
  const [index, setIndex] = useState(() => {
    if (!storageKey) return 0;
    try {
      let saved = sessionStorage.getItem(storageKey);
      if (!saved) {
        const legacy = localStorage.getItem(storageKey);
        if (legacy) {
          localStorage.removeItem(storageKey);
          saved = legacy;
        }
      }
      const found = saved ? pages.findIndex((page) => page.key === saved) : -1;
      return found >= 0 ? found : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    const key = pages[index]?.key;
    if (!storageKey || !key) return;
    try {
      sessionStorage.setItem(storageKey, key);
      localStorage.removeItem(storageKey);
    } catch {
      void 0;
    }
  }, [storageKey, index, pages]);

  return [index, setIndex] as const;
}
