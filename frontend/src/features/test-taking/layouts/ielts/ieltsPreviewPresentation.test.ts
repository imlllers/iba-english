import { describe, expect, it } from "vitest";
import type { ContentItem } from "@/entities/question/types";
import { feedHasSideContent, ieltsSidePreviewSplit, withoutAudio } from "./ieltsPreviewPresentation";

describe("ieltsPreviewPresentation", () => {
  it("treats audio as non-side content", () => {
    const items: ContentItem[] = [{ id: "a1", kind: "audio", mediaId: "m1" }];
    expect(feedHasSideContent(items)).toBe(false);
    expect(ieltsSidePreviewSplit(items)).toBe(false);
  });

  it("split is true when text or image is present without audio", () => {
    const items: ContentItem[] = [{
      id: "t1",
      kind: "text",
      doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Passage" }] }] },
    }];
    expect(feedHasSideContent(withoutAudio(items))).toBe(true);
    expect(ieltsSidePreviewSplit(items)).toBe(true);
  });
});