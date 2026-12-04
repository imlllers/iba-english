import { useEffect } from "react";

export function useAccessCloseTimer(accessUntil: string | null | undefined, onClose: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled || !accessUntil) {
      return;
    }
    const fire = () => onClose();
    const delay = new Date(accessUntil).getTime() - Date.now();
    if (delay <= 0) {
      fire();
      return;
    }
    const timer = window.setTimeout(fire, delay);
    return () => window.clearTimeout(timer);
  }, [accessUntil, enabled, onClose]);
}