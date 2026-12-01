import type { SelectProps } from "@mantine/core";
import type { CSSProperties } from "react";

export const ANSWER_INLINE_SELECT_CLASS = "iba-gap-inline-select";

const ANSWER_SELECT_MAX_WIDTH = 280;

export const gapNumberStyle: CSSProperties = {
  display: "inline",
  marginRight: "0.25em",
  fontSize: "1em",
  lineHeight: "inherit",
  fontWeight: 700,
  color: "inherit",
  verticalAlign: "baseline",
};

const gapControlInput = {
  height: 32,
  minHeight: 32,
  padding: "0 8px",
  border: "1px solid var(--color-field-border)",
  borderRadius: "var(--mantine-radius-sm)",
  background: "var(--mantine-color-body)",
  fontSize: "var(--mantine-font-size-md)",
} as const;

export function gapInputStyles(narrow = false) {
  return {
    root: {
      display: "inline-block",
      width: narrow ? 96 : 160,
      verticalAlign: "middle",
      margin: "6px 2px",
    },
    input: gapControlInput,
  } as const;
}

export function gapSelectFieldWidth(optionLabels: string[]): string {
  const longest = optionLabels.reduce(
    (best, label) => (label.length > best.length ? label : best),
    "–",
  );
  const chars = Math.max(1, Math.min(longest.length, 36));
  const chevron = "1.75rem";
  const sidePad = "16px";
  const slack = "0.75ch";
  return `calc(${chars}ch + ${chevron} + ${sidePad} + ${slack})`;
}

export function gapSelectStylesForOptions(
  optionLabels: string[],
  rootMargin: string | 0 = "6px 2px",
) {
  const fieldWidth = gapSelectFieldWidth(optionLabels);
  return {
    root: {
      display: "inline-block",
      width: fieldWidth,
      maxWidth: ANSWER_SELECT_MAX_WIDTH,
      flex: "0 0 auto",
      margin: rootMargin === 0 ? 0 : rootMargin,
      verticalAlign: "middle",
    },
    wrapper: {
      display: "block",
      width: "100%",
    },
    input: {
      ...gapControlInput,
      width: "100%",
      minWidth: 0,
    },
    section: {
      width: "1.75rem",
      minWidth: "1.75rem",
    },
  } as const;
}

export function gapSelectInlineStyle(optionLabels: string[]): CSSProperties {
  const fieldWidth = gapSelectFieldWidth(optionLabels);
  return {
    width: fieldWidth,
    maxWidth: ANSWER_SELECT_MAX_WIDTH,
    flex: "0 0 auto",
    ["--iba-gap-select-width" as string]: fieldWidth,
  };
}

export function answerSelectLayout(
  optionLabels: string[],
  options?: { rootMargin?: string | 0 },
): {
  className: string;
  style: CSSProperties;
  styles: NonNullable<SelectProps["styles"]>;
  comboboxProps: SelectProps["comboboxProps"];
} {
  const rootMargin = options?.rootMargin ?? "6px 2px";
  return {
    className: ANSWER_INLINE_SELECT_CLASS,
    style: gapSelectInlineStyle(optionLabels),
    styles: gapSelectStylesForOptions(optionLabels, rootMargin),
    comboboxProps: { width: "target" },
  };
}

export function optionLabelsFromChoices(labels: string[]) {
  return labels.length > 0 ? labels : ["–"];
}

export const gapSelectStyles = gapSelectStylesForOptions(["–"]);

export const errorCorrectionInputStyles = {
  root: {
    display: "inline-block",
    width: "6.5em",
    minWidth: "4em",
    maxWidth: "12em",
    margin: "0 0 0 0.25em",
    verticalAlign: "baseline",
    lineHeight: "inherit",
  },
  wrapper: {
    display: "inline-block",
    lineHeight: "inherit",
  },
  input: {
    height: "1em",
    minHeight: "1em",
    padding: 0,
    borderWidth: 0,
    borderBottom: "1px solid var(--mantine-color-iba-6)",
    borderRadius: 0,
    background: "transparent",
    fontSize: "inherit",
    lineHeight: "inherit",
    fontWeight: 500,
  },
} as const;
