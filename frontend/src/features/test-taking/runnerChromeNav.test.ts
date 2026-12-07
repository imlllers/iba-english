import { describe, expect, it } from "vitest";
import { showRunnerForward } from "./runnerChromeNav";

describe("showRunnerForward", () => {
  const canAlways = () => true;

  it("shows forward on the last page in a real attempt", () => {
    expect(showRunnerForward(4, 5, canAlways)).toBe(true);
  });

  it("hides finish on the last page until the page allows moving on", () => {
    expect(showRunnerForward(4, 5, canAlways, false)).toBe(false);
  });

  it("shows finish on the last page in demo preview", () => {
    expect(showRunnerForward(4, 5, canAlways, false, true)).toBe(true);
  });

  it("shows next in demo even when the page has not unlocked forward yet", () => {
    expect(showRunnerForward(2, 5, canAlways, false, true)).toBe(true);
  });
});