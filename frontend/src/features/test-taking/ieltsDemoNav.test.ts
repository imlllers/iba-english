import { describe, expect, it } from "vitest";
import type { SectionPart } from "@/entities/test/types";
import { emptyDoc } from "@/features/question-types/content/contentItems";
import {
  ieltsPartDemoNavClickable,
  partDemoNavTitleClickable,
  partDemoNavUsesIntroEntry,
} from "./ieltsDemoNav";

const part = (patch: Partial<SectionPart> = {}): SectionPart => ({
  id: "p1",
  title: "Part 1",
  instructions: emptyDoc(),
  orderIndex: 0,
  items: [],
  ...patch,
} as SectionPart);

describe("ieltsPartDemoNavClickable", () => {
  it("is false without instruction or part content", () => {
    expect(ieltsPartDemoNavClickable(part())).toBe(false);
  });

  it("is true with filled content feed", () => {
    expect(ieltsPartDemoNavClickable(part({
      items: [{ id: "a1", kind: "audio", mediaId: "m1" }],
    }))).toBe(true);
  });

  it("is true with instruction text", () => {
    expect(ieltsPartDemoNavClickable(part({
      instructions: JSON.stringify({
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Read carefully" }] }],
      }),
    }))).toBe(true);
  });

  it("is true with instruction audio", () => {
    expect(ieltsPartDemoNavClickable(part({ instructionAudioId: "audio-1" }))).toBe(true);
  });
});

describe("partDemoNavUsesIntroEntry", () => {
  it("routes TOEFL and IELTS parts with instruction through part intro", () => {
    expect(partDemoNavUsesIntroEntry("IELTS", part({ instructionAudioId: "a" }))).toBe(true);
    expect(partDemoNavUsesIntroEntry("TOEFL", part({ instructionAudioId: "a" }))).toBe(true);
    expect(partDemoNavUsesIntroEntry("TOEFL", part({
      instructions: JSON.stringify({
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Module 2" }] }],
      }),
    }))).toBe(true);
    expect(partDemoNavUsesIntroEntry("IELTS", part())).toBe(false);
    expect(partDemoNavUsesIntroEntry("IELTS", null)).toBe(false);
    expect(partDemoNavUsesIntroEntry("IELTS", undefined)).toBe(false);
  });
});

describe("partDemoNavTitleClickable", () => {
  it("requires instruction or content for TOEFL and IELTS", () => {
    expect(partDemoNavTitleClickable("TOEFL", part())).toBe(false);
    expect(partDemoNavTitleClickable("IELTS", part())).toBe(false);
    expect(partDemoNavTitleClickable("TOEFL", part({
      instructions: JSON.stringify({
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Hi" }] }],
      }),
    }))).toBe(true);
  });

  it("keeps TOEIC parts clickable", () => {
    expect(partDemoNavTitleClickable("TOEIC", part())).toBe(true);
  });
});