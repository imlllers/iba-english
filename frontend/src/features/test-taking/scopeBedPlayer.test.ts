import { describe, expect, it } from "vitest";
import type { PublicSection, SectionPart } from "@/entities/test/types";
import { pageBedReady, resolveActiveScopeBed } from "./scopeBedPlayer";

const section = (items: PublicSection["items"] = []): PublicSection =>
  ({
    id: "s1",
    title: "Listening",
    instructions: "",
    orderIndex: 0,
    sectionType: "CUSTOM",
    items,
    parts: [],
    materialBlocks: [],
    questions: [],
    timeLimitMinutes: null,
  }) as PublicSection;

const part = (items: SectionPart["items"] = []): SectionPart =>
  ({
    id: "p1",
    title: "Part 1",
    instructions: "",
    orderIndex: 0,
    items,
  }) as SectionPart;

describe("resolveActiveScopeBed", () => {
  it("queues section beds then part beds", () => {
    const bed = resolveActiveScopeBed({
      section: section([{ id: "sa", kind: "audio", mediaId: "sm" }]),
      part: part([{ id: "pa", kind: "audio", mediaId: "pm" }]),
      onIntroPage: false,
    });
    expect(bed?.queue.map((item) => item.mediaId)).toEqual(["sm", "pm"]);
  });

  it("keeps part beds when the section has no bed", () => {
    const bed = resolveActiveScopeBed({
      section: section(),
      part: part([{ id: "pa", kind: "audio", mediaId: "pm" }]),
      onIntroPage: false,
    });
    expect(bed?.queue.map((item) => item.mediaId)).toEqual(["pm"]);
  });

  it("is empty on intro pages", () => {
    expect(resolveActiveScopeBed({
      section: section([{ id: "sa", kind: "audio", mediaId: "sm" }]),
      part: part([{ id: "pa", kind: "audio", mediaId: "pm" }]),
      onIntroPage: true,
    })).toBeNull();
  });
});

describe("pageBedReady", () => {
  it("waits for every bed track", () => {
    const page = {
      section: section([{ id: "sa", kind: "audio", mediaId: "sm" }]),
      part: part([{ id: "pa", kind: "audio", mediaId: "pm" }]),
    };
    expect(pageBedReady(page, new Set())).toBe(false);
    expect(pageBedReady(page, new Set(["bed:section:s1:sa"]))).toBe(false);
    expect(pageBedReady(page, new Set(["bed:section:s1:sa", "bed:part:p1:pa"]))).toBe(true);
  });
});
