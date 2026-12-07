import { describe, expect, it } from "vitest";
import { newScale, validateScale } from "./scoreScale";

describe("scoreScale CUSTOM", () => {
  it("creates empty custom scale", () => {
    const scale = newScale();
    expect(scale.examType).toBe("CUSTOM");
    expect(scale.sections).toEqual([]);
    expect(validateScale({ ...scale, title: "" })).toBe("Укажите название");
    expect(validateScale({ ...scale, title: "My scale" })).toBeNull();
  });

  it("validates percent levels", () => {
    const scale = {
      ...newScale(),
      title: "S",
      levels: [{ label: "B2", min: 0, max: 101 }],
    };
    expect(validateScale(scale)).toContain("0 до 100");
  });
});