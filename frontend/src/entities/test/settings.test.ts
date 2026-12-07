import { describe, expect, it } from "vitest";
import type { TestScoreScale } from "./types";
import { normalizeTestSettings } from "./settings";

const toeicSwScale: TestScoreScale = {
  sourceId: "toeic_sw",
  scale: {
    id: "toeic_sw",
    title: "TOEIC Speaking & Writing",
    sections: [],
    aggregate: "sum",
    round: { step: null, mode: "nearest" },
    levels: [],
  },
  sections: [],
};

describe("normalizeTestSettings", () => {
  it("defaults new timing flags to off", () => {
    const settings = normalizeTestSettings({}, "IELTS");
    expect(settings.autoAdvanceOnPartTimeout).toBe(false);
    expect(settings.pausePartTimerDuringAudio).toBe(false);
  });

  it("keeps enabled timing flags", () => {
    const settings = normalizeTestSettings({
      autoAdvanceOnPartTimeout: true,
      pausePartTimerDuringAudio: true,
    }, "TOEFL");
    expect(settings.autoAdvanceOnPartTimeout).toBe(true);
    expect(settings.pausePartTimerDuringAudio).toBe(true);
  });

  it("defaults TOEFL question numbers to none", () => {
    const settings = normalizeTestSettings({ examType: "TOEFL" }, "TOEFL");
    expect(settings.questionNumberFormat).toBe("none");
  });

  it("defaults TOEFL numbering scope to part when unset", () => {
    const settings = normalizeTestSettings({ examType: "TOEFL" }, "TOEFL");
    expect(settings.questionNumberScope).toBe("part");
  });

  it("keeps an explicit TOEFL numbering scope", () => {
    const settings = normalizeTestSettings({ examType: "TOEFL", questionNumberScope: "test" }, "TOEFL");
    expect(settings.questionNumberScope).toBe("test");
  });

  it("defaults TOEIC S&W numbering scope to section when unset", () => {
    const settings = normalizeTestSettings({ examType: "TOEIC" }, "TOEIC_SW");
    expect(settings.questionNumberScope).toBe("section");
  });

  it("keeps an explicit TOEIC S&W numbering scope", () => {
    const settings = normalizeTestSettings({ examType: "TOEIC", questionNumberScope: "test" }, "TOEIC_SW");
    expect(settings.questionNumberScope).toBe("test");
  });

  it("defaults CUSTOM to all questions per page when unset", () => {
    const settings = normalizeTestSettings({ examType: "CUSTOM" });
    expect(settings.oneQuestionPerPage).toBe(false);
  });

  it("defaults official exam types to one question per page when unset", () => {
    const settings = normalizeTestSettings({ examType: "IELTS" }, "IELTS");
    expect(settings.oneQuestionPerPage).toBe(true);
  });

  it("defaults to section when toeic_sw scale is bound and scope is unset", () => {
    const settings = normalizeTestSettings({
      examType: "TOEIC",
      scoreScale: toeicSwScale,
    });
    expect(settings.questionNumberScope).toBe("section");
  });
});