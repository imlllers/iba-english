import { describe, expect, it } from "vitest";
import { equipmentCheckContinueLabel, equipmentCheckLayout, equipmentCheckSteps } from "./equipmentCheckFlow";

describe("equipmentCheckSteps", () => {
  it("returns no steps when nothing is required", () => {
    expect(equipmentCheckSteps(false, false)).toEqual([]);
  });

  it("returns playback then microphone", () => {
    expect(equipmentCheckSteps(true, true)).toEqual(["playback", "microphone"]);
  });

  it("returns only playback or only microphone", () => {
    expect(equipmentCheckSteps(true, false)).toEqual(["playback"]);
    expect(equipmentCheckSteps(false, true)).toEqual(["microphone"]);
  });
});

describe("equipmentCheckContinueLabel", () => {
  it("marks the last step as Start test", () => {
    const steps = equipmentCheckSteps(true, true);
    expect(equipmentCheckContinueLabel(0, steps)).toBe("Continue");
    expect(equipmentCheckContinueLabel(1, steps)).toBe("Start test");
  });

  it("uses Start test for a single step", () => {
    const steps = equipmentCheckSteps(false, true);
    expect(equipmentCheckContinueLabel(0, steps)).toBe("Start test");
  });
});

describe("equipmentCheckLayout", () => {
  it("maps exam type to runner layout", () => {
    expect(equipmentCheckLayout("TOEFL")).toBe("toefl");
    expect(equipmentCheckLayout("TOEIC")).toBe("toeic");
    expect(equipmentCheckLayout("IELTS")).toBe("ielts");
    expect(equipmentCheckLayout("CUSTOM")).toBe("custom");
  });
});