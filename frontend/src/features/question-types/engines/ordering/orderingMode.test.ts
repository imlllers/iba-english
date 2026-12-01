import { describe, expect, it } from "vitest";
import { derangeById, isOrderingSlotsMode, isOrderingWords, mixOrderingBank, orderingPresentation, shuffleStable } from "./orderingMode";

describe("orderingMode", () => {
  it("uses explicit presentation", () => {
    expect(orderingPresentation({ presentation: "slots" })).toBe("slots");
    expect(orderingPresentation({ presentation: "list", prefix: "The" })).toBe("list");
    expect(isOrderingSlotsMode({ presentation: "list", distractors: [{ id: "x", text: "was" }] })).toBe(false);
  });

  it("falls back to distractors and frame for legacy options", () => {
    expect(orderingPresentation({ items: [] })).toBe("list");
    expect(orderingPresentation({ distractors: [{ id: "d", text: "was" }] })).toBe("slots");
    expect(orderingPresentation({ prefix: "The" })).toBe("slots");
  });

  it("detects words by joiner", () => {
    expect(isOrderingWords({ joiner: " " })).toBe(true);
    expect(isOrderingWords({ joiner: "\n" })).toBe(false);
    expect(isOrderingWords({})).toBe(true);
  });

  it("shuffles stably", () => {
    const source = ["a", "b", "c", "d", "e"];
    expect(shuffleStable(source, "q1")).toEqual(shuffleStable(source, "q1"));
    expect([...shuffleStable(source, "q1")].sort()).toEqual([...source].sort());
  });

  it("never keeps the forbidden id order", () => {
    const source = [
      { id: "a", text: "1" },
      { id: "b", text: "2" },
      { id: "c", text: "3" },
      { id: "d", text: "4" },
    ];
    const key = source.map((item) => item.id);
    const first = derangeById(source, "q1", [key]);
    const second = derangeById(source, "q1", [key]);
    expect(first).toEqual(second);
    expect(first.map((item) => item.id)).not.toEqual(key);
    expect(derangeById(source, "q2", [key]).map((item) => item.id)).not.toEqual(key);
    for (let index = 0; index < 80; index += 1) {
      expect(derangeById(source, `seed-${index}`, [key]).map((item) => item.id)).not.toEqual(key);
    }
    const pair = [
      { id: "x", text: "First" },
      { id: "y", text: "Second" },
    ];
    expect(derangeById(pair, "pair", [["x", "y"]]).map((item) => item.id)).toEqual(["y", "x"]);
  });

  it("mixes the bank so extras are not a tail after the key items", () => {
    const items = [
      { id: "a", text: "A" },
      { id: "b", text: "B" },
      { id: "c", text: "C" },
    ];
    const extras = [
      { id: "d", text: "D" },
      { id: "e", text: "E" },
    ];
    const extraIds = new Set(extras.map((item) => item.id));
    for (let index = 0; index < 40; index += 1) {
      const mixed = mixOrderingBank(items, extras, `bank-${index}`);
      expect(mixed.map((item) => item.id)).not.toEqual([...items, ...extras].map((item) => item.id));
      expect(mixed.slice(-extras.length).every((item) => extraIds.has(item.id))).toBe(false);
    }
  });
});
