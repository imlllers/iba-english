import { describe, expect, it } from "vitest";
import type { SectionPart } from "@/entities/test/types";
import {
  anyPartHasContentBedAudio,
  contentBedQueue,
  sectionBlocksPartContentAudio,
  scopeHasInstructionAudio,
} from "./scopeContentAudio";

describe("scopeContentAudio", () => {
  it("detects instruction audio id", () => {
    expect(scopeHasInstructionAudio({ instructionAudioId: "abc" })).toBe(true);
    expect(scopeHasInstructionAudio({ instructionAudioId: "" })).toBe(false);
  });

  it("builds bed queue from feed items", () => {
    const queue = contentBedQueue("section", "s1", [
      { id: "t1", kind: "text", doc: { type: "doc", content: [] } },
      { id: "a1", kind: "audio", mediaId: "m1" },
    ]);
    expect(queue).toEqual([{ key: "bed:section:s1:a1", mediaId: "m1" }]);
  });

  it("detects section bed blocking part feed", () => {
    const parts = [
      { id: "p1", title: "P", instructions: "", orderIndex: 0, items: [{ id: "a", kind: "audio", mediaId: "x" }] },
    ] as SectionPart[];
    expect(sectionBlocksPartContentAudio([{ id: "sa", kind: "audio", mediaId: "y" }])).toBe(true);
    expect(anyPartHasContentBedAudio(parts)).toBe(true);
  });
});