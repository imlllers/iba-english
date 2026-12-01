import { describe, expect, it } from "vitest";
import { matchingAnswerKeyChoiceLabel, matchingOptionChoiceLabel, matchingOptionLabelStyle, optionLabel } from "./format";

describe("optionLabel", () => {
  it("defaults to upper letters", () => {
    expect(matchingOptionLabelStyle(undefined)).toBe("upper");
    expect(optionLabel(0)).toBe("A");
    expect(optionLabel(2, null)).toBe("C");
  });

  it("formats roman numerals", () => {
    expect(optionLabel(0, "roman")).toBe("i");
    expect(optionLabel(1, "roman")).toBe("ii");
    expect(optionLabel(6, "roman")).toBe("vii");
  });

  it("formats lower case and arabic", () => {
    expect(optionLabel(0, "lower")).toBe("a");
    expect(optionLabel(3, "arabic")).toBe("4");
  });

  it("supports no markers", () => {
    expect(matchingOptionLabelStyle("none")).toBe("none");
    expect(optionLabel(0, "none")).toBe("");
    expect(matchingOptionChoiceLabel(1, "Heading", "none")).toBe("Heading");
    expect(matchingAnswerKeyChoiceLabel(1, "Heading", "none")).toBe("Heading");
  });
});