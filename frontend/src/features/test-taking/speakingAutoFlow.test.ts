import { describe, expect, it } from "vitest";
import { isSpeakingAutoFlow, speakingPageRecorded } from "./speakingAutoFlow";

describe("speakingPageRecorded", () => {
  const questions = [
    { id: "s1", type: "SPEAKING_RECORDING" },
    { id: "r1", type: "SINGLE_CHOICE" },
  ];

  it("waits for the recording on the page", () => {
    expect(speakingPageRecorded(questions, {}, new Set())).toBe(false);
  });

  it("is done after the recording completes or is saved", () => {
    expect(speakingPageRecorded(questions, {}, new Set(["s1"]))).toBe(true);
    expect(speakingPageRecorded(questions, { s1: { mediaId: "m1" } }, new Set())).toBe(true);
  });
});

describe("isSpeakingAutoFlow", () => {
  const custom = { sectionType: "CUSTOM" as const, speakingAutoFlow: null as boolean | null };
  const recording = [{ type: "SPEAKING_RECORDING" }];

  it("turns on for a speaking question in any section and exam", () => {
    expect(isSpeakingAutoFlow("CUSTOM", custom, recording)).toBe(true);
    expect(isSpeakingAutoFlow("IELTS", { sectionType: "LISTENING", speakingAutoFlow: null }, recording)).toBe(true);
    expect(isSpeakingAutoFlow("TOEFL", { sectionType: "SPEAKING", speakingAutoFlow: null }, recording)).toBe(true);
  });

  it("respects explicit false", () => {
    expect(isSpeakingAutoFlow("TOEIC", { ...custom, speakingAutoFlow: false }, recording)).toBe(false);
  });

  it("is off without a speaking recording", () => {
    expect(isSpeakingAutoFlow("TOEFL", { sectionType: "SPEAKING", speakingAutoFlow: true }, [{ type: "SINGLE_CHOICE" }])).toBe(false);
    expect(isSpeakingAutoFlow("TOEFL", { sectionType: "SPEAKING", speakingAutoFlow: true })).toBe(false);
  });
});
