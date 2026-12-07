import { describe, expect, it } from "vitest";
import type { PublicQuestion } from "@/entities/question/types";
import type { RunnerPage } from "./runnerPages";
import { audioDrivenTimedPage, pageHasGateAudio, questionTimerReady } from "./pageAudioGate";

const question = (id: string, extras: Partial<PublicQuestion["settings"]> = {}): PublicQuestion =>
  ({
    id,
    type: "SINGLE_CHOICE",
    promptContent: { type: "doc", content: [] },
    options: {},
    settings: extras,
    scoringConfig: { points: 1 },
  }) as unknown as PublicQuestion;

const page = (questions: PublicQuestion[], extras: Partial<RunnerPage> = {}): RunnerPage =>
  ({
    key: "p",
    start: 1,
    end: questions.length,
    count: questions.length,
    questions,
    section: { id: "s", title: "Custom", sectionType: "CUSTOM", materialBlocks: [], items: [] },
    part: null,
    block: null,
    ...extras,
  }) as unknown as RunnerPage;

describe("audioDrivenTimedPage", () => {
  it("is true when a timed question has audio", () => {
    const current = page([question("q1", {
      timeLimitSeconds: 20,
      content: [{ id: "a", kind: "audio", mediaId: "m" }],
    })]);
    expect(pageHasGateAudio(current)).toBe(true);
    expect(audioDrivenTimedPage(current)).toBe(true);
  });

  it("is false without a question timer", () => {
    const current = page([question("q1", {
      content: [{ id: "a", kind: "audio", mediaId: "m" }],
    })]);
    expect(audioDrivenTimedPage(current)).toBe(false);
  });

  it("counts section bed audio", () => {
    const current = page([question("q1", { timeLimitSeconds: 20 })], {
      section: {
        id: "s",
        title: "Custom",
        instructions: "",
        orderIndex: 0,
        timeLimitMinutes: null,
        sectionType: "CUSTOM",
        materialBlocks: [],
        items: [{ id: "ba", kind: "audio", mediaId: "bm" }],
        questions: [],
      },
    } as unknown as Partial<RunnerPage>);
    expect(audioDrivenTimedPage(current)).toBe(true);
  });
});

describe("questionTimerReady beds", () => {
  it("waits for section bed audio before the question timer", () => {
    const item = question("q1", { timeLimitSeconds: 20 });
    const current = page([item], {
      section: {
        id: "s",
        title: "Custom",
        instructions: "",
        orderIndex: 0,
        timeLimitMinutes: null,
        sectionType: "CUSTOM",
        materialBlocks: [],
        items: [{ id: "ba", kind: "audio", mediaId: "bm" }],
        questions: [],
      },
    } as unknown as Partial<RunnerPage>);
    expect(questionTimerReady(current, [], new Set(), item)).toBe(false);
    expect(questionTimerReady(current, [], new Set(["bed:section:s:ba"]), item)).toBe(true);
  });
});
