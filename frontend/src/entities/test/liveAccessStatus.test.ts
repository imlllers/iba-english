import { describe, expect, it } from "vitest";
import { liveAccessStatus } from "./liveAccessStatus";
import type { TestSummary } from "./types";

function published(partial: Partial<TestSummary>): TestSummary {
  return {
    id: "1",
    title: "T",
    examPreset: null,
    status: "PUBLISHED",
    questionCount: 1,
    updatedAt: "2026-01-01T00:00:00+03:00",
    ...partial,
  };
}

describe("liveAccessStatus", () => {
  it("switches from scheduled to open when time passes", () => {
    const test = published({
      accessStatus: "SCHEDULED",
      currentAccess: {
        id: "a",
        testId: "1",
        publicToken: "tok",
        availableFrom: "2026-03-10T09:00:00+03:00",
        availableUntil: "2026-03-10T11:00:00+03:00",
      },
    });
    expect(liveAccessStatus(test, new Date("2026-03-10T08:00:00+03:00").getTime())).toBe("SCHEDULED");
    expect(liveAccessStatus(test, new Date("2026-03-10T09:30:00+03:00").getTime())).toBe("OPEN");
  });
});