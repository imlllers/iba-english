import type {
  AnswerData,
  InlineOptions,
  Item,
  JudgementOptions,
  MatchingOptions,
  OrderingOptions,
  Question,
  SegmentOptions,
  TextRule,
} from "@/entities/question/types";
import type { AnswerMark } from "@/entities/attempt/types";
import { blankIds, blankKinds } from "@/features/question-types/content";
import { inlineDropdownChoiceItems } from "@/features/question-types/engines/inline/sharedDropdownChoices";
import { formatQuestionRange } from "@/features/question-types/numbering";
import { engineOf, judgementText } from "@/features/question-types/registry";
import { letter, matchingOptionChoiceLabel } from "@/shared/lib/format";

export type SheetRow = {
  key: string;
  label: string;
  given: string;
  expected: string;
  mark: AnswerMark;
};

const EMPTY = "–";

function itemNumberLabel(start: number, count: number, index: number): string {
  if (count > 1) {
    return String(start + index);
  }
  return index === 0 ? String(start) : "";
}

function itemsOf(value: unknown): Item[] {
  return Array.isArray(value) ? (value as Item[]) : [];
}

function choiceLabel(list: Item[], id: string): string {
  const trimmed = id.trim();
  if (!trimmed) return "";
  const index = list.findIndex((item) => item.id === trimmed);
  if (index < 0) return "";
  const label = (list[index].text ?? "").trim();
  return label ? `${letter(index)} – ${label}` : letter(index);
}

function matchingChoiceLabel(list: Item[], id: string, style?: MatchingOptions["optionLabelStyle"]): string {
  const trimmed = id.trim();
  if (!trimmed) return "";
  const index = list.findIndex((item) => item.id === trimmed);
  if (index < 0) return "";
  return matchingOptionChoiceLabel(index, list[index]?.text ?? "", style);
}

function accepted(rule: unknown): string {
  if (rule && typeof rule === "object" && "accepted" in rule) {
    return ((rule as TextRule).accepted ?? []).map((item) => String(item).trim()).filter(Boolean).join(" / ");
  }
  return typeof rule === "string" ? rule : "";
}

function text(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

export function sheetRows(
  question: Question,
  answer: AnswerData,
  marks: Record<string, AnswerMark> | undefined,
  start: number,
  count: number,
): SheetRow[] {
  if (!marks || Object.keys(marks).length === 0) return [];
  const key = question.answerKey ?? {};
  const options = question.options;
  const markOf = (id: string): AnswerMark => marks[id] ?? "empty";
  const single = (given: string, expected: string): SheetRow[] => [
    { key: "_", label: formatQuestionRange(start, count), given: given || EMPTY, expected: expected || EMPTY, mark: markOf("_") },
  ];

  switch (engineOf(question.type)) {
    case "CHOICE": {
      const list = itemsOf(options);
      return single(
        choiceLabel(list, text(answer.optionId)) || EMPTY,
        choiceLabel(list, String(key.correctOptionId ?? "")) || EMPTY,
      );
    }
    case "MULTI_CHOICE": {
      const list = itemsOf(options);
      const selected = Array.isArray(answer.optionIds) ? (answer.optionIds as string[]) : [];
      const correct = (key.correctOptionIds as string[] | undefined) ?? [];
      if (count > 1) {
        return Array.from({ length: count }, (_, index) => {
          const expectedId = correct[index] ?? "";
          const givenId = selected[index] ?? "";
          const slotMark = marks[expectedId] ?? marks[String(index)];
          const mark: AnswerMark = slotMark
            ?? (!givenId
              ? "empty"
              : expectedId
                ? (givenId === expectedId ? "correct" : "wrong")
                : (correct.includes(givenId) ? "correct" : "wrong"));
          return {
            key: expectedId || String(index),
            label: String(start + index),
            given: choiceLabel(list, givenId) || EMPTY,
            expected: choiceLabel(list, expectedId) || EMPTY,
            mark,
          };
        });
      }
      const letters = (ids: string[]) =>
        ids.map((id) => choiceLabel(list, id)).filter(Boolean).join(", ");
      return single(letters(selected) || EMPTY, letters(correct) || EMPTY);
    }
    case "JUDGEMENT": {
      const statements = (options as JudgementOptions | undefined)?.statements ?? [];
      const given = (answer.answers as Record<string, string> | undefined) ?? {};
      const expected = (key.answers as Record<string, string> | undefined) ?? {};
      return statements.map((statement, index) => ({
        key: statement.id,
        label: itemNumberLabel(start, count, index),
        given: given[statement.id] ? judgementText(given[statement.id]) : EMPTY,
        expected: expected[statement.id] ? judgementText(expected[statement.id]) : EMPTY,
        mark: markOf(statement.id),
      }));
    }
    case "INLINE": {
      const inlineOptions = options as InlineOptions | undefined;
      const dropdownBlanks = new Set(
        blankKinds(question.promptContent)
          .filter((item) => item.kind === "dropdown")
          .map((item) => item.id),
      );
      const given = (answer.blanks as Record<string, string> | undefined) ?? {};
      const expected = (key.blanks as Record<string, unknown> | undefined) ?? {};
      const show = (blankId: string, value: unknown) => {
        if (dropdownBlanks.has(blankId) && inlineOptions && typeof value === "string" && value.trim()) {
          const list = inlineDropdownChoiceItems(inlineOptions, blankId);
          const label = choiceLabel(list, value);
          if (label) return label;
        }
        return accepted(value) || text(value);
      };
      return blankIds(question.promptContent).map((blankId, index) => ({
        key: blankId,
        label: String(start + index),
        given: show(blankId, given[blankId]) || EMPTY,
        expected: show(blankId, expected[blankId]) || EMPTY,
        mark: markOf(blankId),
      }));
    }
    case "MATCHING": {
      const matching = options as MatchingOptions | undefined;
      const right = matching?.right ?? [];
      const given = (answer.pairs as Record<string, string> | undefined) ?? {};
      const expected = (key.pairs as Record<string, string> | undefined) ?? {};
      return (matching?.left ?? []).map((item, index) => ({
        key: item.id,
        label: itemNumberLabel(start, count, index),
        given: matchingChoiceLabel(right, given[item.id] ?? "", matching?.optionLabelStyle) || EMPTY,
        expected: matchingChoiceLabel(right, expected[item.id] ?? "", matching?.optionLabelStyle) || EMPTY,
        mark: markOf(item.id),
      }));
    }
    case "ORDERING": {
      const ordering = options as OrderingOptions | undefined;
      const all = [...(ordering?.items ?? []), ...(ordering?.distractors ?? [])];
      const sequence = (ids: unknown) =>
        (Array.isArray(ids) ? (ids as string[]) : [])
          .map((id) => all.find((item) => item.id === id)?.text?.trim() || EMPTY)
          .join(" → ");
      return single(sequence(answer.order), sequence(key.order));
    }
    case "ERROR_HUNT": {
      const segments = (options as SegmentOptions | undefined)?.segments ?? [];
      const errors = (key.errors as Record<string, TextRule> | undefined) ?? {};
      const given = (answer.corrections as Record<string, string> | undefined) ?? {};
      const ordered = segments.filter((segment) => errors[segment.id]).map((segment) => segment.id);
      const ids = ordered.length ? ordered : Object.keys(errors);
      return ids.map((errorId, index) => {
        const original = segments.find((segment) => segment.id === errorId)?.text?.trim();
        return {
          key: errorId,
          label: itemNumberLabel(start, count, index),
          given: text(given[errorId]) || EMPTY,
          expected: `${original ? `${original} → ` : ""}${accepted(errors[errorId]) || EMPTY}`,
          mark: markOf(errorId),
        };
      });
    }
    case "TEXT_ANSWER":
      return single(text(answer.text), accepted(key) || text(key.text));
    default:
      return [];
  }
}

export const MARK_LABELS: Record<AnswerMark, string> = {
  correct: "Верно",
  wrong: "Неверно",
  empty: "Нет ответа",
};
