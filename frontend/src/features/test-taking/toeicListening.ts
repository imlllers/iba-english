import type { ContentItem } from "@/entities/question/types";
import type { ExamDisplayType, PartExample, PublicSection, SectionPart } from "@/entities/test/types";
import { instructionHasContent, toInstructionDoc } from "@/features/question-types/content/instructionDoc";
import { scopeHasInstructionAudio } from "@/features/question-types/content/scopeContentAudio";
import type { RunnerPage } from "./runnerPages";

export type IntroAudio = { key: string; mediaId: string };

export function isToeicListening(examType: string | null | undefined, sectionType: string | undefined) {
  return examType === "TOEIC" && sectionType === "LISTENING";
}

export function sectionIntroPageInFlow(section: PublicSection, examType: ExamDisplayType): boolean {
  if (examType === "IELTS") {
    return true;
  }
  return instructionHasContent(toInstructionDoc(section.instructions ?? "")) || scopeHasInstructionAudio(section);
}

export function pageIntroAudios(
  intro: "section" | "part",
  section: PublicSection,
  part: SectionPart | null,
  examType: ExamDisplayType,
  options?: { includeExample?: boolean },
): IntroAudio[] {
  if (intro === "section") {
    return scopeIntroAudios(section, null);
  }
  return scopeIntroAudios(section, part, {
    includeSectionInstruction: !sectionIntroPageInFlow(section, examType),
    example: options?.includeExample ? part?.example : undefined,
  });
}

export function scopeIntroAudios(
  section: PublicSection,
  part: SectionPart | null,
  options?: { example?: PartExample | null; includeSectionInstruction?: boolean },
): IntroAudio[] {
  const queue: IntroAudio[] = [];
  const includeSection = options?.includeSectionInstruction !== false;
  if (includeSection && scopeHasInstructionAudio(section)) {
    queue.push({ key: `intro:section:${section.id}`, mediaId: section.instructionAudioId! });
  }
  if (part && scopeHasInstructionAudio(part)) {
    queue.push({ key: `intro:part:${part.id}`, mediaId: part.instructionAudioId! });
  }
  if (part) {
    for (const block of options?.example?.blocks ?? []) {
      if (block.kind === "audio" && block.mediaId) {
        queue.push({ key: `intro:example:${block.id}`, mediaId: block.mediaId });
      }
    }
  }
  return queue;
}

export function questionAnswerSeconds(question: RunnerPage["questions"][number]): number {
  const seconds = question.settings?.timeLimitSeconds;
  return typeof seconds === "number" && seconds > 0 ? seconds : 0;
}

export function screenAnswerSeconds(page: RunnerPage): number {
  let max = 0;
  for (const question of page.questions) {
    max = Math.max(max, questionAnswerSeconds(question));
  }
  return max;
}

export function screenHasTimedQuestions(page: RunnerPage): boolean {
  return page.questions.some((question) => questionAnswerSeconds(question) > 0);
}

export function questionHasAudio(question: RunnerPage["questions"][number]): boolean {
  return question.settings?.content?.some((item: ContentItem) => item.kind === "audio" && item.mediaId) === true
    || Boolean(question.settings?.mediaId && question.settings?.mediaKind === "audio");
}

export function blockHasAudio(block: RunnerPage["block"]): boolean {
  if (!block) {
    return false;
  }
  const items = block.items ?? [];
  if (items.some((item) => item.kind === "audio" && item.mediaId)) {
    return true;
  }
  return block.mediaKind === "audio" && Boolean(block.mediaId);
}

export function pageHasExamAudio(page: RunnerPage): boolean {
  if (page.questions.length === 1 && !page.block) {
    return questionHasAudio(page.questions[0]);
  }
  if (page.block) {
    return blockHasAudio(page.block);
  }
  return page.questions.some(questionHasAudio);
}