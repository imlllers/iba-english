import { describe, expect, it } from "vitest";
import { errorExplanationsEnabled } from "@/entities/test/settings";
import { runnerLayoutOf, usesStackedTakeChrome } from "./runnerLayout";

describe("runnerLayoutOf", () => {
  it("maps CUSTOM to custom layout", () => {
    expect(runnerLayoutOf("CUSTOM")).toBe("custom");
  });

  it("keeps official exam layouts", () => {
    expect(runnerLayoutOf("IELTS")).toBe("ielts");
    expect(runnerLayoutOf("TOEFL")).toBe("toefl");
    expect(runnerLayoutOf("TOEIC")).toBe("toeic");
  });
});

describe("usesStackedTakeChrome", () => {
  it("does not use stacked chrome for CUSTOM", () => {
    expect(usesStackedTakeChrome("CUSTOM")).toBe(false);
  });

  it("uses stacked chrome for official exams", () => {
    expect(usesStackedTakeChrome("IELTS")).toBe(true);
    expect(usesStackedTakeChrome("TOEFL")).toBe(true);
    expect(usesStackedTakeChrome("TOEIC")).toBe(true);
  });
});

describe("errorExplanationsEnabled", () => {
  it("enables explanations for CUSTOM only", () => {
    expect(errorExplanationsEnabled("CUSTOM")).toBe(true);
    expect(errorExplanationsEnabled("IELTS")).toBe(false);
    expect(errorExplanationsEnabled("TOEFL")).toBe(false);
    expect(errorExplanationsEnabled("TOEIC")).toBe(false);
  });
});