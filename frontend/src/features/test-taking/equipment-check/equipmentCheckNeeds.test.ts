import { describe, expect, it } from "vitest";
import type { PublicQuestion } from "@/entities/question/types";
import type { PublicSection, PublicTest } from "@/entities/test/types";
import { equipmentCheckForTest } from "./equipmentCheckNeeds";

const emptyDoc = { type: "doc" as const, content: [{ type: "paragraph" }] };

function question(partial: Partial<PublicQuestion> & Pick<PublicQuestion, "type">): PublicQuestion {
  return {
    id: "q1",
    promptContent: emptyDoc,
    options: {},
    scoringConfig: {},
    orderIndex: 0,
    required: true,
    settings: {},
    ...partial,
  };
}

function testWith(sections: PublicSection[]): PublicTest {
  return {
    title: "Demo",
    description: "",
    settings: {},
    sections,
  };
}

function section(partial: Partial<PublicSection>): PublicSection {
  return {
    id: "s1",
    title: "Section",
    instructions: "",
    orderIndex: 0,
    sectionType: "CUSTOM",
    timeLimitMinutes: null,
    questions: [],
    ...partial,
  };
}

describe("equipmentCheckForTest", () => {
  it("is off when the test has neither media nor speaking", () => {
    const test = testWith([section({ questions: [question({ type: "SINGLE_CHOICE" })] })]);
    expect(equipmentCheckForTest(test)).toEqual({ checkPlayback: false, checkMicrophone: false });
  });

  it("asks for playback when a question has audio", () => {
    const test = testWith([section({
      questions: [question({
        type: "SINGLE_CHOICE",
        settings: { content: [{ id: "a1", kind: "audio", mediaId: "m1" }] },
      })],
    })]);
    expect(equipmentCheckForTest(test)).toEqual({ checkPlayback: true, checkMicrophone: false });
  });

  it("asks for playback when a material block has video", () => {
    const test = testWith([section({
      materialBlocks: [{
        id: "b1",
        title: "Clip",
        instructions: "",
        content: emptyDoc,
        items: [{ id: "v1", kind: "video", mediaId: "vid" }],
        orderIndex: 0,
      }],
    })]);
    expect(equipmentCheckForTest(test)).toEqual({ checkPlayback: true, checkMicrophone: false });
  });

  it("asks for the microphone when there is a speaking task", () => {
    const test = testWith([section({
      sectionType: "SPEAKING",
      questions: [question({ type: "SPEAKING_RECORDING" })],
    })]);
    expect(equipmentCheckForTest(test)).toEqual({ checkPlayback: false, checkMicrophone: true });
  });

  it("asks for both when speaking has a video prompt", () => {
    const test = testWith([section({
      sectionType: "SPEAKING",
      questions: [question({
        type: "SPEAKING_RECORDING",
        settings: { content: [{ id: "v1", kind: "video", mediaId: "vid" }] },
      })],
    })]);
    expect(equipmentCheckForTest(test)).toEqual({ checkPlayback: true, checkMicrophone: true });
  });
});
