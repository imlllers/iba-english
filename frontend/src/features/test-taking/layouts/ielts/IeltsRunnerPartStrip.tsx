import { Group, Text, UnstyledButton } from "@mantine/core";
import type { AnswerData } from "@/entities/question/types";
import type { QuestionNumberFormat } from "@/entities/test/types";
import { isSlotAnswered, navQuestionLabel, questionSlotCount } from "@/features/question-types/numbering";
import { navUnits } from "../../navUnits";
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
  const chips: { slot: number; page: RunnerPage; answered: boolean; focused: boolean; allowed: boolean }[] = [];

  for (const page of scopePages) {
    const pageIndex = pages.indexOf(page);
    const allowed = canGoTo(pageIndex);
    for (const unit of navUnits(page, answers, "IELTS")) {
      for (let slot = unit.start; slot <= unit.end; slot += 1) {
        let answered = false;
        let cursor = page.start;
        for (const question of page.questions) {
          const count = questionSlotCount(question, "IELTS");
          if (slot >= cursor && slot < cursor + count) {
            answered = isSlotAnswered(question, answers[question.id], slot - cursor);
            break;
          }
          cursor += count;
        }
        chips.push({
          slot,
          page,
          answered,
          focused: page.key === current.key && focusSlot === slot,
          allowed,
        });
      }
    }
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
        {chips.map((chip) => {
          const label = navQuestionLabel(chip.slot, 1, numberFormat);
          return (
            <UnstyledButton
              key={`${chip.page.key}-${chip.slot}`}
              type="button"
              aria-current={chip.focused ? "step" : undefined}
              aria-disabled={!chip.allowed}
              disabled={!chip.allowed}
              aria-label={`Question ${label}${chip.answered ? ", answered" : ""}`}
              className={[
                "runner-ielts-footer-slot",
                chip.answered ? "runner-ielts-footer-slot--answered" : "",
                chip.focused ? "runner-ielts-footer-slot--focused" : "",
              ].filter(Boolean).join(" ")}
              style={{ outline: "none", boxShadow: "none" }}
              onClick={() => onGoToSlot(chip.slot, scopePages)}
            >
              <Text
                span
                size="sm"
                fw={600}
                style={{
                  fontVariantNumeric: "tabular-nums",
                  lineHeight: 1,
                  transform: label.length > 1 ? "scale(0.92)" : undefined,
                }}
              >
                {label}
              </Text>
            </UnstyledButton>
          );
        })}
      </Group>
    </Group>
  );
}