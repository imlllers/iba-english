import type { SelectOption } from "@/shared/ui/Select";
import {
  answerSelectLayout,
  gapSelectFieldWidth,
  optionLabelsFromChoices,
} from "../gapStyles";

export function matchingSelectWidthLabels(selectOptions: SelectOption[]) {
  return optionLabelsFromChoices(selectOptions.map((option) => option.label));
}

export function matchingAnswerSelectProps(selectOptions: SelectOption[]) {
  const labels = matchingSelectWidthLabels(selectOptions);
  return answerSelectLayout(labels, { rootMargin: 0 });
}

export function matchingAnswerSelectStyle(selectOptions: SelectOption[]) {
  const labels = matchingSelectWidthLabels(selectOptions);
  return { width: gapSelectFieldWidth(labels), maxWidth: 280, flex: "0 0 auto" as const };
}