import type { DocNode } from "@/entities/question/types";

export type GapAdjacentAffix = { before: string; after: string };

export type InlineGapLayout = {
  textAt: Record<number, string>;
  blankAffix: Record<number, GapAdjacentAffix>;
};

const CURRENCY = "[$£€¥]";
const CURRENCY_THEN_NUMBER = new RegExp(`(${CURRENCY})\\s*\\d+\\s*$`);
const CURRENCY_FLUSH = new RegExp(`(${CURRENCY})$`);
const LABEL_THEN_CURRENCY = new RegExp(`\\d+\\s+(${CURRENCY})\\s*$`);

function pullBeforeAffix(source: string): { text: string; before: string } {
  const currencyThenNumber = source.match(CURRENCY_THEN_NUMBER);
  if (currencyThenNumber) {
    const before = currencyThenNumber[1];
    const text = source.slice(0, -currencyThenNumber[0].length);
    return { text, before };
  }
  const labelThenCurrency = source.match(LABEL_THEN_CURRENCY);
  if (labelThenCurrency) {
    const before = labelThenCurrency[1];
    const text = source.slice(0, -labelThenCurrency[0].length);
    return { text, before };
  }
  const currencyFlush = source.match(CURRENCY_FLUSH);
  if (currencyFlush) {
    const before = currencyFlush[1];
    const text = source.slice(0, -currencyFlush[0].length);
    return { text, before };
  }
  const match = source.match(/(\S+)$/);
  if (!match) {
    return { text: source, before: "" };
  }
  const token = match[1];
  if (/^\d+$/.test(token)) {
    return { text: source, before: "" };
  }
  return {
    text: source.slice(0, -token.length),
    before: token,
  };
}

export function layoutGapAdjacentInlines(children: DocNode[]): InlineGapLayout {
  const textAt: Record<number, string> = {};
  children.forEach((child, index) => {
    if (child.type === "text") {
      textAt[index] = child.text ?? "";
    }
  });
  const blankAffix: Record<number, GapAdjacentAffix> = {};

  children.forEach((child, index) => {
    if (child.type !== "blank") {
      return;
    }
    let before = "";
    let after = "";
    const prev = children[index - 1];
    if (prev?.type === "text") {
      const source = textAt[index - 1] ?? "";
      const pulled = pullBeforeAffix(source);
      before = pulled.before;
      textAt[index - 1] = pulled.text;
    }
    const next = children[index + 1];
    if (next?.type === "text") {
      const source = textAt[index + 1] ?? "";
      const match = source.match(/^(\S+)/);
      if (match) {
        after = match[1];
        textAt[index + 1] = source.slice(after.length);
      }
    }
    if (before || after) {
      blankAffix[index] = { before, after };
    }
  });

  return { textAt, blankAffix };
}