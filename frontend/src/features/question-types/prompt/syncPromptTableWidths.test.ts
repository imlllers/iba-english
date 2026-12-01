import { describe, expect, it } from "vitest";
import { syncedPromptTableWidth } from "./syncPromptTableWidths";

describe("syncedPromptTableWidth", () => {
  it("returns null for fewer than two tables", () => {
    expect(syncedPromptTableWidth([], 400)).toBeNull();
    expect(syncedPromptTableWidth([200], 400)).toBeNull();
  });

  it("uses midpoint between min and max natural widths", () => {
    expect(syncedPromptTableWidth([280, 480], 1000)).toBe(380);
    expect(syncedPromptTableWidth([100, 200, 300], 1000)).toBe(200);
  });

  it("caps by container width", () => {
    expect(syncedPromptTableWidth([200, 600], 350)).toBe(350);
  });

  it("ignores zero-width entries when at least two positive widths exist", () => {
    expect(syncedPromptTableWidth([0, 100, 300], 1000)).toBe(200);
  });
});