import type { AnswerData } from "@/entities/question/types";
import type { ExamDisplayType, SectionType } from "@/entities/test/types";

export function speakingPageRecorded(
  questions: { id: string; type: string }[],
  answers: Record<string, AnswerData | undefined>,
  completed: ReadonlySet<string>,
): boolean {
  return questions.every((question) =>
    question.type !== "SPEAKING_RECORDING"
    || completed.has(question.id)
    || Boolean(answers[question.id]?.mediaId));
}

export function pageHasSpeakingRecording(questions: { type: string }[] | undefined): boolean {
  return Boolean(questions?.some((question) => question.type === "SPEAKING_RECORDING"));
}

export function isSpeakingAutoFlow(
  examType: ExamDisplayType | undefined,
  section: { sectionType: SectionType; speakingAutoFlow?: boolean | null } | undefined,
  questions?: { type: string }[],
): boolean {
  void examType;
  if (!section || section.speakingAutoFlow === false) {
    return false;
  }
  return pageHasSpeakingRecording(questions);
}
