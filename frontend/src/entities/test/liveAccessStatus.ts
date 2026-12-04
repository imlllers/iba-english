import { windowState } from "@/features/calendar/calendarModel";
import type { AccessStatus, TestSummary } from "@/entities/test/types";

export function liveAccessStatus(test: TestSummary, nowMs = Date.now()): AccessStatus | TestSummary["status"] {
  if (test.status !== "PUBLISHED") {
    return "DRAFT";
  }
  const access = test.currentAccess;
  if (access?.publicToken) {
    const state = windowState(access.availableFrom, access.availableUntil, nowMs);
    if (state === "open") {
      return "OPEN";
    }
    if (state === "upcoming") {
      return "SCHEDULED";
    }
    if ((test.extraAccessCount ?? 0) > 0) {
      return test.accessStatus ?? "CLOSED";
    }
    return "CLOSED";
  }
  return test.accessStatus ?? "CLOSED";
}