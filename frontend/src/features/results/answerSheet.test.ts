import { describe, expect, it } from "vitest";
import type { Question } from "@/entities/question/types";
import { SHARED_DROPDOWN_CHOICES_KEY } from "@/features/question-types/engines/inline/sharedDropdownChoices";
import { sheetRows } from "./answerSheet";

describe("sheetRows", () => {
  it("shows choice labels for inline dropdown blanks, not raw option ids", () => {
    const optA = "906d0d85-4262-4f34-be47-77c71f872e55";
    const optB = "b2222222-2222-2222-2222-222222222222";
    const blankId = "blank-1";
    const question = {
      id: "q-gapped",
      type: "GAPPED_TEXT",
      promptContent: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "blank", attrs: { id: blankId, kind: "dropdown" } }],
          },
        ],
      },
      options: {
        choices: {
          [blankId]: [
            { id: optA, text: "first option" },
            { id: optB, text: "second option" },
          ],
        },
      },
      answerKey: {
        blanks: { [blankId]: optB },
      },
      scoringConfig: {},
      orderIndex: 0,
      required: true,
      settings: {},
    } as Question;

    const rows = sheetRows(
      question,
      { blanks: { [blankId]: optA } },
      { [blankId]: "wrong" },
      23,
      1,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].given).toBe("A – first option");
    expect(rows[0].expected).toBe("B – second option");
    expect(rows[0].given).not.toContain(optA);
  });

  it("uses shared dropdown list for sentence gaps (IELTS-style)", () => {
    const optA = "906d0d85-4262-4f34-be47-77c71f872e55";
    const optB = "fafd0450-379c-46f9-bda1-0159b39d9177";
    const blankA = "blank-a";
    const blankB = "blank-b";
    const shared = [
      { id: optA, text: "west" },
      { id: optB, text: "east" },
    ];
    const question = {
      id: "q-sentence-gaps",
      type: "SENTENCE_GAPS",
      promptContent: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "blank", attrs: { id: blankA, kind: "dropdown" } },
              { type: "text", text: " " },
              { type: "blank", attrs: { id: blankB, kind: "dropdown" } },
            ],
          },
        ],
      },
      options: {
        sharedDropdownChoices: true,
        choices: { [SHARED_DROPDOWN_CHOICES_KEY]: shared },
      },
      answerKey: { blanks: { [blankA]: optB, [blankB]: optA } },
      scoringConfig: {},
      orderIndex: 0,
      required: true,
      settings: {},
    } as Question;

    const rows = sheetRows(
      question,
      { blanks: { [blankA]: optA, [blankB]: optB } },
      { [blankA]: "wrong", [blankB]: "wrong" },
      23,
      2,
    );

    expect(rows).toHaveLength(2);
    expect(rows[0].given).toBe("A – west");
    expect(rows[0].expected).toBe("B – east");
    expect(rows[1].given).toBe("B – east");
    expect(rows[1].expected).toBe("A – west");
  });

  it("uses one question number for CUSTOM matching rows", () => {
    const leftA = "left-a";
    const leftB = "left-b";
    const rightA = "right-a";
    const question = {
      id: "q-match",
      type: "MATCHING",
      promptContent: { type: "doc", content: [] },
      options: {
        left: [
          { id: leftA, text: "Section A" },
          { id: leftB, text: "Section B" },
        ],
        right: [{ id: rightA, text: "Heading" }],
      },
      answerKey: { pairs: { [leftA]: rightA, [leftB]: rightA } },
      scoringConfig: {},
      orderIndex: 0,
      required: true,
      settings: {},
    } as Question;

    const rows = sheetRows(
      question,
      { pairs: { [leftA]: rightA, [leftB]: rightA } },
      { [leftA]: "correct", [leftB]: "correct" },
      5,
      1,
    );

    expect(rows.map((row) => row.label)).toEqual(["5", ""]);
  });
});