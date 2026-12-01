import { describe, expect, it } from "vitest";
import type { ContentItem, Question } from "@/entities/question/types";
import {
  previewListenAudioItems,
  previewListenVisualItems,
  toeflBlockPreviewLayout,
} from "./toeflPreviewPresentation";

const textItem: ContentItem = {
  id: "t1",
  kind: "text",
  doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Passage" }] }] },
};

const audioItem: ContentItem = { id: "a1", kind: "audio", mediaId: "m1" };

const imageItem: ContentItem = { id: "i1", kind: "image", mediaId: "img1" };

function choiceQuestion(id: string): Question {
  return {
    id,
    type: "SINGLE_CHOICE",
    promptContent: { type: "doc", content: [] },
    settings: {},
    options: { choices: ["A", "B"] },
    answerKey: { choice: 0 },
    scoringConfig: {},
    orderIndex: 0,
    required: true,
  };
}

describe("toeflBlockPreviewLayout", () => {
  it("enables listen-only preview for multi-question audio groups", () => {
    const layout = toeflBlockPreviewLayout(
      [textItem, audioItem],
      [choiceQuestion("q1"), choiceQuestion("q2")],
      "LISTENING",
    );
    expect(layout.audioGroupListenOnly).toBe(true);
    expect(layout.splitWorkspace).toBe(false);
    expect(layout.inBlockContext).toBe(false);
    expect(layout.hideTaskAudioOnQuestions).toBe(true);
  });

  it("split workspace when block has side text and questions", () => {
    const layout = toeflBlockPreviewLayout(
      [textItem],
      [choiceQuestion("q1")],
      "READING",
    );
    expect(layout.audioGroupListenOnly).toBe(false);
    expect(layout.splitWorkspace).toBe(true);
    expect(layout.centeredQuestionPane).toBe(false);
  });

  it("centers pane when group has no passage and question is not full-width type", () => {
    const layout = toeflBlockPreviewLayout(
      [],
      [choiceQuestion("q1")],
      "READING",
    );
    expect(layout.centeredQuestionPane).toBe(true);
  });

  it("uses full-width stack for ORDER_SENTENCES", () => {
    const layout = toeflBlockPreviewLayout(
      [],
      [{ ...choiceQuestion("q1"), type: "ORDER_SENTENCES" }],
      "READING",
    );
    expect(layout.centeredQuestionPane).toBe(false);
  });

  it("stacks split for speaking with passage", () => {
    const layout = toeflBlockPreviewLayout(
      [textItem],
      [choiceQuestion("q1")],
      "SPEAKING",
    );
    expect(layout.splitWorkspace).toBe(true);
    expect(layout.stackSplitLayout).toBe(true);
  });
});

describe("previewListenItems", () => {
  it("splits visual and audio feeds", () => {
    const items = [textItem, audioItem, imageItem];
    expect(previewListenVisualItems(items).map((item) => item.id)).toEqual(["i1"]);
    expect(previewListenAudioItems(items).map((item) => item.id)).toEqual(["a1"]);
  });
});