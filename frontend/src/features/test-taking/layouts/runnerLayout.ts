import type { ExamDisplayType } from "@/entities/test/types";

export type RunnerLayout = "ielts" | "toeic" | "toefl" | "custom";
export type RunnerStackedLayout = "ielts" | "toeic" | "toefl";

export function runnerLayoutOf(examType: ExamDisplayType | null | undefined): RunnerLayout {
  if (examType === "CUSTOM") return "custom";
  if (examType === "TOEIC") return "toeic";
  if (examType === "TOEFL") return "toefl";
  return "ielts";
}

export function usesStackedTakeChrome(examType: ExamDisplayType | null | undefined): boolean {
  return examType === "TOEFL" || examType === "TOEIC" || examType === "IELTS";
}

export function stackedLayoutOf(examType: ExamDisplayType | null | undefined): RunnerStackedLayout {
  if (examType === "TOEIC") return "toeic";
  if (examType === "TOEFL") return "toefl";
  return "ielts";
}
