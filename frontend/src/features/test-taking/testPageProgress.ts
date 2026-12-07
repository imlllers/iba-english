export function clearTestPageProgress(storageKey: string) {
  try {
    sessionStorage.removeItem(storageKey);
    localStorage.removeItem(storageKey);
    const prefix = `${storageKey}:`;
    const toRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(prefix)) {
        toRemove.push(key);
      }
    }
    toRemove.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    void 0;
  }
}

export function isNavigationReload() {
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === "reload";
}

export function shouldClearProgressOnPageHide() {
  return !isNavigationReload();
}