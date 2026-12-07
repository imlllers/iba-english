import { Group, Text, UnstyledButton } from "@mantine/core";
import type { AnswerData } from "@/entities/question/types";
import type { QuestionNumberFormat } from "@/entities/test/types";
import { isSlotAnswered, navQuestionLabel, questionSlotCount } from "@/features/question-types/numbering";
import type { ToeflPage } from "../toefl/toeflPages";
import type { RunnerPage } from "../../runnerPages";

type IeltsRunnerPartStripProps = {
  partTitle: string;
  partId: string;
  pages: RunnerPage[];
  current: RunnerPage;
  focusSlot: number | null;
  answers: Record<string, AnswerData>;
  numberFormat: QuestionNumberFormat;
  canGoTo: (pageIndex: number) => boolean;
  onGoToSlot: (slot: number, within: RunnerPage[]) => void;
};

function partPages(pages: RunnerPage[], partId: string): RunnerPage[] {
  return pages.filter((page) => {
    if ((page as ToeflPage).intro) {
      return false;
    }
    return page.part?.id === partId;
  });
}

function pageFullyAnswered(page: RunnerPage, answers: Record<string, AnswerData>): boolean {
  if (!page.questions.length) {
    return false;
  }
  for (const question of page.questions) {
    const slots = questionSlotCount(question, "IELTS");
    for (let slot = 0; slot < slots; slot += 1) {
      if (!isSlotAnswered(question, answers[question.id], slot, "IELTS")) {
        return false;
      }
    }
  }
  return true;
}

export function IeltsRunnerPartStrip({
  partTitle,
  partId,
  pages,
  current,
  focusSlot,
  answers,
  numberFormat,
  canGoTo,
  onGoToSlot,
}: IeltsRunnerPartStripProps) {
  const scopePages = partPages(pages, partId);
  const chips: {
    key: string;
    label: string;
    range: boolean;
    answered: boolean;
    focused: boolean;
    allowed: boolean;
    start: number;
  }[] = [];

  for (const page of scopePages) {
    const pageIndex = pages.indexOf(page);
    const allowed = canGoTo(pageIndex);
    const focused = page.key === current.key
      && (focusSlot === null || (focusSlot >= page.start && focusSlot <= page.end));
    chips.push({
      key: page.key,
      label: navQuestionLabel(page.start, page.count, numberFormat),
      range: page.count > 1,
      answered: pageFullyAnswered(page, answers),
      focused,
      allowed,
      start: page.start,
    });
  }

  if (!chips.length) {
    return null;
  }

  return (
    <Group
      gap="sm"
      wrap="nowrap"
      align="center"
      className="runner-ielts-part-strip"
      style={{ minWidth: 0, maxWidth: "100%" }}
    >
      <Text
        size="sm"
        fw={600}
        style={{
          flex: "none",
          lineHeight: "var(--mantine-line-height-sm)",
          whiteSpace: "nowrap",
        }}
      >
        {partTitle}
      </Text>
      <Group
        gap={4}
        wrap="nowrap"
        className="runner-ielts-part-strip-chips"
        style={{ minWidth: 0, overflow: "auto hidden", flex: "1 1 auto" }}
      >
        {chips.map((chip) => (
          <UnstyledButton
            key={chip.key}
            type="button"
            aria-current={chip.focused ? "step" : undefined}
            aria-disabled={!chip.allowed}
            disabled={!chip.allowed}
            aria-label={`Question ${chip.label}${chip.answered ? ", answered" : ""}`}
            className={[
              "runner-ielts-footer-slot",
              chip.range ? "runner-ielts-footer-slot--range" : "",
              chip.answered ? "runner-ielts-footer-slot--answered" : "",
              chip.focused ? "runner-ielts-footer-slot--focused" : "",
            ].filter(Boolean).join(" ")}
            style={{ outline: "none", boxShadow: "none" }}
            onClick={() => onGoToSlot(chip.start, scopePages)}
          >
            <Text
              span
              size="sm"
              fw={600}
              style={{
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1,
                whiteSpace: "nowrap",
              }}
            >
              {chip.label}
            </Text>
          </UnstyledButton>
        ))}
      </Group>
    </Group>
  );
}