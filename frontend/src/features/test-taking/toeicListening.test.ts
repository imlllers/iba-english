import { describe, expect, it } from "vitest";
import type { PublicSection } from "@/entities/test/types";
import { pageIntroAudios, scopeIntroAudios } from "./toeicListening";

describe("scopeIntroAudios", () => {
  const section: PublicSection = {
    id: "s1",
    title: "Listening",
    instructions: "",
    orderIndex: 0,
    sectionType: "LISTENING",
    timeLimitMinutes: null,
    questions: [],
    instructionAudioId: "inst-1",
    items: [{ id: "bed", kind: "audio", mediaId: "bed-1" }],
  };

  it("uses instruction audio, not content feed", () => {
    const queue = scopeIntroAudios(section, null);
    expect(queue).toEqual([{ key: "intro:section:s1", mediaId: "inst-1" }]);
  });

  it("includes part instruction audio on part intro", () => {
    const queue = pageIntroAudios("part", section, {
      id: "p1",
      title: "Part",
      instructions: "",
      orderIndex: 0,
      instructionAudioId: "inst-p",
    });
    expect(queue.some((item) => item.mediaId === "inst-p")).toBe(true);
    expect(queue.some((item) => item.mediaId === "bed-1")).toBe(false);
  });
});