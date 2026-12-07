import { describe, expect, it } from "vitest";
import type { TestSettings } from "@/entities/test/types";
import type { RunnerPage } from "../../runnerPages";
import { canGoToToeflPage } from "./toeflNavigation";
import { forwardConfirmCopy, needsForwardConfirm } from "../../runnerNavigation";

const settings = (patch: Partial<TestSettings> = {}): TestSettings => ({
  requireParticipantName: false,
  requireParticipantEmail: false,
  allowBackToQuestions: true,
  allowBackToPart: false,
  allowBackToSection: true,
  focusLossMaxWarnings: null,
  audioAutoStart: false,
  videoAutoStart: false,
  questionNumberFormat: "1",
  questionNumberScope: "test",
  examType: "TOEFL",
  oneQuestionPerPage: true,
  errorExplanationMode: "off",
  showResultToParticipant: true,
  resultDetail: "score_only",
  maxAttempts: null,
  timeLimitMinutes: null,
  availableFrom: null,
  availableUntil: null,
  emailResultToParticipant: false,
  scoreScale: null,
  ...patch,
});

const page = (
  sectionId: string,
  partId: string | null,
  key: string,
  extra?: { section?: string; part?: string; allowBackToPart?: boolean | null },
): RunnerPage => ({
  key,
  sectionIndex: 0,
  section: {
    id: sectionId,
    title: extra?.section ?? sectionId,
    sectionType: "READING",
    orderIndex: 0,
    instructions: "",
    items: [],
    questions: [],
    materialBlocks: [],
    parts: [],
    timeLimitMinutes: null,
    allowBackToPart: extra?.allowBackToPart ?? false,
    allowBackToQuestions: true,
  },
  part: partId
    ? {
        id: partId,
        title: extra?.part ?? partId,
        instructions: "",
        orderIndex: 0,
        items: [],
        timeLimitMinutes: null,
        oneQuestionPerPage: null,
      }
    : null,
  block: null,
  questions: [],
  start: 1,
  count: 1,
  end: 1,
});

describe("forward confirm", () => {
  it("does not confirm inside the same part", () => {
    const pages = [page("s1", "p1", "a"), page("s1", "p1", "b")];
    expect(needsForwardConfirm(0, 1, pages, settings(), false)).toBe(false);
  });

  it("confirms on a part boundary when return to parts is off", () => {
    const pages = [page("s1", "p1", "a"), page("s1", "p2", "b")];
    expect(needsForwardConfirm(0, 1, pages, settings({ allowBackToPart: false }), false)).toBe(true);
  });

  it("does not confirm from section intro into the first part", () => {
    const pages = [
      page("s1", null, "intro", { section: "Reading Section" }),
      page("s1", "p1", "m1", { part: "Module 1" }),
    ];
    expect(needsForwardConfirm(0, 1, pages, settings({ allowBackToPart: false }), false)).toBe(false);
  });

  it("does not confirm on a part boundary when return to parts is on", () => {
    const pages = [
      page("s1", "p1", "a", { allowBackToPart: true }),
      page("s1", "p2", "b", { allowBackToPart: true }),
    ];
    expect(needsForwardConfirm(0, 1, pages, settings({ allowBackToPart: true }), false)).toBe(false);
  });

  it("confirms on a section boundary when return to sections is off", () => {
    const pages = [page("s1", "p1", "a"), page("s2", "p2", "b")];
    expect(needsForwardConfirm(0, 1, pages, settings({ allowBackToSection: false }), false)).toBe(true);
  });

  it("does not confirm in demo even when return is locked", () => {
    const pages = [page("s1", "p1", "a"), page("s1", "p2", "b")];
    expect(needsForwardConfirm(0, 1, pages, settings(), true)).toBe(false);
  });

  it("uses part titles in the dialog", () => {
    const current = page("s1", "p1", "a", { part: "Module 1" });
    const next = page("s1", "p2", "b", { part: "Module 2" });
    expect(forwardConfirmCopy(current, next)).toEqual({
      title: "End of Module 1",
      body: "This is the end of Module 1. You will not be able to come back to it after you start Module 2",
      confirmLabel: "Continue",
      cancelLabel: "Return",
    });
  });
});

describe("canGoToToeflPage after leaving a module", () => {
  const pages = [
    page("s1", "p1", "m1"),
    page("s1", "p2", "m2"),
  ];

  it("still allows Next into the next module", () => {
    expect(canGoToToeflPage(pages, 0, 1, { allowBackToPart: false }, false)).toBe(true);
  });

  it("blocks Back into the previous module when return to parts is off", () => {
    expect(canGoToToeflPage(pages, 1, 0, { allowBackToPart: false }, false)).toBe(false);
  });

  it("allows Back into the previous module when return to parts is on", () => {
    const open = [
      page("s1", "p1", "m1", { allowBackToPart: true }),
      page("s1", "p2", "m2", { allowBackToPart: true }),
    ];
    expect(canGoToToeflPage(open, 1, 0, { allowBackToPart: true }, false)).toBe(true);
  });

  it("allows Back inside the current module when questions may be revisited", () => {
    const inside = [page("s1", "p2", "a"), page("s1", "p2", "b")];
    expect(canGoToToeflPage(inside, 1, 0, { allowBackToQuestions: true }, false)).toBe(true);
  });
});
