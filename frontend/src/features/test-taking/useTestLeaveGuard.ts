import { useEffect, useState } from "react";
import { useBlocker } from "react-router-dom";
import { clearTestPageProgress, shouldClearProgressOnPageHide } from "./testPageProgress";

export function useTestLeaveGuard(pageStorageKey: string | undefined, enabled: boolean) {
  const [leaveOpen, setLeaveOpen] = useState(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      enabled && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (blocker.state === "blocked") {
      setLeaveOpen(true);
    }
  }, [blocker.state]);

  useEffect(() => {
    if (enabled) {
      return;
    }
    setLeaveOpen(false);
    if (blocker.state === "blocked") {
      blocker.proceed();
    }
  }, [enabled, blocker]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const onPageHide = (event: PageTransitionEvent) => {
      if (event.persisted || !pageStorageKey || !shouldClearProgressOnPageHide()) {
        return;
      }
      clearTestPageProgress(pageStorageKey);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [enabled, pageStorageKey]);

  const confirmLeave = () => {
    if (pageStorageKey) {
      clearTestPageProgress(pageStorageKey);
    }
    setLeaveOpen(false);
    if (blocker.state === "blocked") {
      blocker.proceed();
    }
  };

  const cancelLeave = () => {
    setLeaveOpen(false);
    if (blocker.state === "blocked") {
      blocker.reset();
    }
  };

  return { leaveOpen, confirmLeave, cancelLeave };
}