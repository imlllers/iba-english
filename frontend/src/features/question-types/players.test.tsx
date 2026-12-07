import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { PublicQuestion, QuestionType } from "@/entities/question/types";
import { QuestionPlayer, isAnswered } from "./QuestionPlayer";
import { QUESTION_TYPES } from "./registry";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
  class ResizeObserverStub {
    observe() {
      return undefined;
    }
    unobserve() {
      return undefined;
    }
    disconnect() {
      return undefined;
    }
  }
  Object.defineProperty(window, "ResizeObserver", { writable: true, value: ResizeObserverStub });
});

afterEach(cleanup);

const question = (type: QuestionType, options: unknown = {}): PublicQuestion => ({
  id: `q-${type}`,
  type,
  promptContent: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Prompt" }] }] },
  options,
  scoringConfig: {},
  orderIndex: 0,
  required: true,
  settings: {},
});

function renderPlayer(ui: ReactElement) {
  return render(<MantineProvider>{ui}</MantineProvider>);
}

describe("question players", () => {
  it.each(QUESTION_TYPES.filter((type) => type !== "SHORT_WRITTEN"))("%s renders with empty data and no answer", (type) => {
    const emptyOptions =
      type === "MATCHING" ? { left: [], right: [] }
      : type === "ORDER_SENTENCES" ? { items: [] }
      : {};
    renderPlayer(
      <QuestionPlayer
        question={question(type, emptyOptions)}
        kicker="Задание 1"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    expect(screen.getAllByText("Задание 1").length).toBeGreaterThan(0);
    expect(isAnswered(question(type, emptyOptions), {})).toBe(false);
  });

  it("single choice sends the option id", () => {
    const onAnswer = vi.fn();
    renderPlayer(<QuestionPlayer question={question("SINGLE_CHOICE", [{ id: "a", text: "went" }, { id: "b", text: "goes" }])} kicker="1" answer={{}} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByLabelText(/goes/));
    expect(onAnswer).toHaveBeenCalledWith({ optionId: "b" });
  });

  it("matching keeps option bank order with roman labels above questions", () => {
    const q = question("MATCHING", {
      optionLabelStyle: "roman",
      rightTitle: "List of Headings",
      right: [
        { id: "r1", text: "Alpha heading" },
        { id: "r2", text: "Beta heading" },
        { id: "r3", text: "Gamma heading" },
      ],
      left: [{ id: "l1", text: "Section A" }],
      allowReuse: false,
    });
    renderPlayer(
      <QuestionPlayer question={q} kicker="27" startNumber={27} answer={{}} onAnswer={() => undefined} />,
    );
    expect(screen.getByText("List of Headings")).toBeTruthy();
    const alpha = screen.getByText("Alpha heading");
    const beta = screen.getByText("Beta heading");
    const gamma = screen.getByText("Gamma heading");
    const section = screen.getByText("Section A");
    expect(alpha.compareDocumentPosition(beta) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(beta.compareDocumentPosition(gamma) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(gamma.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("CUSTOM matching shows one question number and no numbers on statements", () => {
    const q = question("MATCHING", {
      left: [
        { id: "l1", text: "Section A" },
        { id: "l2", text: "Section B" },
      ],
      right: [{ id: "r1", text: "Alpha heading" }],
    });
    renderPlayer(
      <QuestionPlayer
        examType="CUSTOM"
        question={q}
        kicker="5"
        startNumber={5}
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    expect(screen.getAllByText("5").length).toBeGreaterThan(0);
    expect(screen.queryByText("6")).toBeNull();
    expect(screen.getByText("Section A")).toBeTruthy();
    expect(screen.getByText("Section B")).toBeTruthy();
  });

  it("matching without markers flows option texts in one paragraph", () => {
    const q = question("MATCHING", {
      optionLabelStyle: "none",
      right: [
        { id: "r1", text: "Red" },
        { id: "r2", text: "Blue" },
      ],
      left: [{ id: "l1", text: "Pick" }],
    });
    const { container } = renderPlayer(
      <QuestionPlayer question={q} kicker="1" startNumber={1} answer={{}} onAnswer={() => undefined} />,
    );
    const frame = container.querySelector('[style*="border: 1px solid"]');
    const paragraph = frame?.querySelector("p");
    expect(paragraph?.textContent).toContain("Red");
    expect(paragraph?.textContent).toContain("Blue");
  });

  it("IELTS short written hides visible question number", () => {
    renderPlayer(
      <QuestionPlayer
        examType="IELTS"
        hideAnswer
        question={question("SHORT_WRITTEN")}
        kicker="12"
        answer={{}}
      />,
    );
    expect(document.querySelector(".question-kicker")).toBeNull();
  });

  it("CUSTOM short written stacks prompt above the answer field", () => {
    const { container } = renderPlayer(
      <QuestionPlayer
        examType="CUSTOM"
        question={question("SHORT_WRITTEN")}
        kicker="1"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    expect(container.querySelector("[data-written-split]")).toBeNull();
  });

  it("TOEFL short written stacks prompt above the answer field", () => {
    const { container } = renderPlayer(
      <QuestionPlayer
        examType="TOEFL"
        question={question("SHORT_WRITTEN")}
        kicker="1"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    expect(container.querySelector("[data-written-split]")).toBeNull();
    const prompt = screen.getByText("Prompt");
    const field = screen.getByLabelText("Answer");
    expect(prompt.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("IELTS single choice labels options as A B without parentheses", () => {
    renderPlayer(
      <QuestionPlayer
        examType="IELTS"
        hideBlankNumbers
        question={question("SINGLE_CHOICE", [{ id: "a", text: "one" }, { id: "b", text: "two" }])}
        kicker="1"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    const list = document.querySelector(".iba-choice-list");
    expect(list?.textContent).toContain("A");
    expect(list?.textContent).toContain("B");
    expect(list?.textContent).not.toContain("(A)");
  });

  it("sentence gaps number only paragraphs with blanks", () => {
    const gaps = question("SENTENCE_GAPS", {});
    gaps.promptContent = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "• Context line" }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Their work could be delayed by the " },
            { type: "blank", attrs: { id: "b1" } },
          ],
        },
        { type: "paragraph", content: [{ type: "text", text: "• Another context" }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Before they go they need " },
            { type: "blank", attrs: { id: "b2" } },
          ],
        },
      ],
    };
    renderPlayer(
      <QuestionPlayer
        question={gaps}
        kicker="21-22"
        startNumber={21}
        examType="IELTS"
        hideBlankNumbers
        parenLetters
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    expect(screen.queryByText("• Context line")).toBeTruthy();
    expect(screen.getAllByText(/^21$/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^22$/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/^23$/)).toBeNull();
  });

  it("TOEFL gapped text hides question numbers beside blanks", () => {
    const gapped = question("GAPPED_TEXT", {});
    gapped.promptContent = {
      type: "doc",
      content: [{
        type: "paragraph",
        content: [
          { type: "text", text: "Word " },
          { type: "blank", attrs: { id: "b1" } },
        ],
      }],
    };
    const { container } = renderPlayer(
      <QuestionPlayer
        question={gapped}
        kicker="9"
        startNumber={9}
        examType="TOEFL"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    const blank = container.querySelector('[data-gap-blank="b1"]');
    expect(blank?.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(blank?.textContent ?? "").not.toMatch(/^9/);
  });

  it("IELTS gapped text shows question numbers beside blanks", () => {
    const gapped = question("GAPPED_TEXT", {});
    gapped.promptContent = {
      type: "doc",
      content: [{
        type: "paragraph",
        content: [
          { type: "text", text: "Word " },
          { type: "blank", attrs: { id: "b1" } },
        ],
      }],
    };
    const { container } = renderPlayer(
      <QuestionPlayer
        question={gapped}
        kicker="9"
        startNumber={9}
        examType="IELTS"
        hideBlankNumbers
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    const blank = container.querySelector('[data-gap-blank="b1"]');
    expect(blank?.textContent ?? "").toMatch(/^9/);
  });

  it("TOEIC single choice labels options as (A) (B)", () => {
    renderPlayer(
      <QuestionPlayer
        examType="TOEIC"
        question={question("SINGLE_CHOICE", [{ id: "a", text: "one" }, { id: "b", text: "two" }])}
        kicker="1"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    expect(screen.getByText("(A)")).toBeTruthy();
    expect(screen.getByText("(B)")).toBeTruthy();
  });

  it("multiple select keeps option order", () => {
    const onAnswer = vi.fn();
    const options = [{ id: "a", text: "one" }, { id: "b", text: "two" }, { id: "c", text: "three" }];
    renderPlayer(<QuestionPlayer question={question("MULTIPLE_SELECT", options)} kicker="1" answer={{ optionIds: ["c"] }} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByLabelText(/one/));
    expect(onAnswer).toHaveBeenCalledWith({ optionIds: ["a", "c"] });
  });

  it("multiple select rejects a third pick when limit is reached but keeps options enabled", () => {
    const onAnswer = vi.fn();
    const options = [{ id: "a", text: "one" }, { id: "b", text: "two" }, { id: "c", text: "three" }];
    const base = question("MULTIPLE_SELECT", options);
    renderPlayer(
      <QuestionPlayer
        question={{ ...base, settings: { selectCount: 2 } }}
        kicker="1"
        answer={{ optionIds: ["a", "b"] }}
        onAnswer={onAnswer}
      />,
    );
    const remaining = screen.getByRole("checkbox", { name: /three/i }) as HTMLInputElement;
    expect(remaining.disabled).toBe(false);
    fireEvent.click(remaining);
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it("ordering can be changed with keyboard arrows", () => {
    const onAnswer = vi.fn();
    const options = { items: [{ id: "x", text: "First" }, { id: "y", text: "Second" }] };
    renderPlayer(<QuestionPlayer question={question("ORDER_SENTENCES", options)} kicker="1" answer={{}} onAnswer={onAnswer} />);
    fireEvent.keyDown(screen.getByLabelText(/“Second”/), { key: "ArrowUp" });
    expect(onAnswer).toHaveBeenCalledWith({ order: ["y", "x"] });
  });

  it("ordering list keeps stable part numbers when reordered", () => {
    const onAnswer = vi.fn();
    const options = {
      joiner: "\n",
      items: [{ id: "a", text: "One" }, { id: "b", text: "Two" }],
    };
    renderPlayer(<QuestionPlayer question={question("ORDER_SENTENCES", options)} kicker="1" answer={{}} onAnswer={onAnswer} />);
    const row = (text: string) => screen.getByLabelText(new RegExp(text)).closest("li") as HTMLElement;
    expect(row("One").textContent).toMatch(/^1One/);
    expect(row("Two").textContent).toMatch(/^2Two/);
    fireEvent.keyDown(screen.getByLabelText(/“Two”/), { key: "ArrowUp" });
    expect(row("Two").textContent).toMatch(/^2Two/);
    expect(row("One").textContent).toMatch(/^1One/);
  });

  it("ordering bank does not keep extras after the key items", () => {
    const options = {
      presentation: "slots" as const,
      items: [
        { id: "a", text: "alpha" },
        { id: "b", text: "bravo" },
        { id: "c", text: "charlie" },
      ],
      distractors: [
        { id: "d", text: "delta" },
        { id: "e", text: "echo" },
      ],
      joiner: " ",
    };
    renderPlayer(<QuestionPlayer question={question("ORDER_SENTENCES", options)} kicker="1" answer={{}} onAnswer={() => undefined} />);
    const labels = [...screen.getByLabelText("Word bank").querySelectorAll("[aria-label]")]
      .map((node) => node.getAttribute("aria-label"));
    expect(labels).not.toEqual([
      "Drag “alpha”",
      "Drag “bravo”",
      "Drag “charlie”",
      "Drag “delta”",
      "Drag “echo”",
    ]);
    const extraLabels = new Set(["Drag “delta”", "Drag “echo”"]);
    expect(labels.slice(-2).every((label) => extraLabels.has(label ?? ""))).toBe(false);
  });

  it("ordering slots do not place a word via click", () => {
    const onAnswer = vi.fn();
    const options = {
      presentation: "slots" as const,
      items: [
        { id: "a", text: "tour guides" },
        { id: "b", text: "were" },
      ],
      distractors: [{ id: "d", text: "was" }],
      prefix: "The",
      suffix: "fantastic.",
      joiner: " ",
    };
    renderPlayer(<QuestionPlayer question={question("ORDER_SENTENCES", options)} kicker="1" answer={{}} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByLabelText("Drag “tour guides”"));
    fireEvent.click(screen.getByLabelText("Slot 1, empty"));
    expect(onAnswer).not.toHaveBeenCalled();
    expect(isAnswered(question("ORDER_SENTENCES", options), { order: ["a", null] })).toBe(true);
  });

  it("renders dollar blank as number then $", () => {
    const gapped = question("GAPPED_TEXT", {});
    gapped.promptContent = {
      type: "doc",
      content: [{
        type: "paragraph",
        content: [
          { type: "text", text: "$ 2 " },
          { type: "blank", attrs: { id: "b1" } },
        ],
      }],
    };
    const { container } = renderPlayer(
      <QuestionPlayer
        question={gapped}
        kicker="2"
        startNumber={2}
        examType="IELTS"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    const blank = container.querySelector('[data-gap-blank="b1"]');
    const text = blank?.textContent ?? "";
    expect(text.indexOf("2")).toBeLessThan(text.indexOf("$"));
  });

  it("shows the blank number before a flush prefix symbol", () => {
    const gapped = question("GAPPED_TEXT", {});
    gapped.promptContent = {
      type: "doc",
      content: [{
        type: "paragraph",
        content: [
          { type: "text", text: "Amount " },
          { type: "text", text: "$" },
          { type: "blank", attrs: { id: "b1" } },
        ],
      }],
    };
    const { container } = renderPlayer(
      <QuestionPlayer
        question={gapped}
        kicker="9"
        startNumber={9}
        examType="CUSTOM"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    const blank = container.querySelector('[data-gap-blank="b1"]');
    const text = blank?.textContent ?? "";
    expect(text.indexOf("9")).toBeLessThan(text.indexOf("$"));
    expect(container.textContent).toContain("Amount ");
  });

  it("TOEFL gapped text does not show a Questions range", () => {
    const gapped = question("GAPPED_TEXT", {});
    gapped.promptContent = {
      type: "doc",
      content: [{
        type: "paragraph",
        content: [
          { type: "text", text: "The cat is " },
          { type: "blank", attrs: { id: "b1" } },
          { type: "text", text: " and " },
          { type: "blank", attrs: { id: "b2" } },
        ],
      }],
    };
    renderPlayer(
      <QuestionPlayer
        question={gapped}
        kicker="1-2"
        startNumber={1}
        examType="TOEFL"
        numberFormat="none"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    expect(screen.queryByText(/Questions/)).toBeNull();
  });

  it("TOEFL gapped text shows a Questions range when numbering is on", () => {
    const gapped = question("GAPPED_TEXT", {});
    gapped.promptContent = {
      type: "doc",
      content: [{
        type: "paragraph",
        content: [
          { type: "text", text: "The cat is " },
          { type: "blank", attrs: { id: "b1" } },
          { type: "text", text: " and " },
          { type: "blank", attrs: { id: "b2" } },
        ],
      }],
    };
    renderPlayer(
      <QuestionPlayer
        question={gapped}
        kicker="1-2"
        startNumber={1}
        examType="TOEFL"
        numberFormat="1"
        answer={{}}
        onAnswer={() => undefined}
      />,
    );
    expect(screen.getByText(/Questions 1-2/)).toBeTruthy();
  });

  it("read-only players do not accept input", () => {
    const onAnswer = vi.fn();
    renderPlayer(<QuestionPlayer question={question("SINGLE_CHOICE", [{ id: "a", text: "went" }])} kicker="1" answer={{ optionId: "a" }} readOnly />);
    const radio = screen.getByLabelText(/went/) as HTMLInputElement;
    expect(radio.checked).toBe(true);
    expect(radio.disabled).toBe(true);
    expect(onAnswer).not.toHaveBeenCalled();
  });
});
