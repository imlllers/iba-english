import type { ExamDisplayType, SectionPart } from "@/entities/test/types";
import { contentItemFilled, scopeItems } from "@/features/question-types/content/contentItems";
import { instructionHasContent, toInstructionDoc } from "@/features/question-types/content/instructionDoc";
import { scopeHasInstructionAudio } from "@/features/question-types/content/scopeContentAudio";

export function partHasInstructionForDemoNav(part: SectionPart | null | undefined): boolean {
  if (!part) {
    return false;
  }
  if (instructionHasContent(toInstructionDoc(part.instructions)) || scopeHasInstructionAudio(part)) {
    return true;
  }
  return scopeItems(part).some(contentItemFilled);
}

export const ieltsPartDemoNavClickable = partHasInstructionForDemoNav;

export function partDemoNavTitleClickable(examType: ExamDisplayType, part: SectionPart | null | undefined): boolean {
  if (examType === "TOEIC" || examType === "CUSTOM") {
    return true;
  }
  if (examType === "TOEFL" || examType === "IELTS") {
    return partHasInstructionForDemoNav(part);
  }
  return true;
}

export function partHasScopeIntro(part: SectionPart | null | undefined): boolean {
  if (!part) {
    return false;
  }
  return instructionHasContent(toInstructionDoc(part.instructions)) || scopeHasInstructionAudio(part);
}

export function partDemoNavUsesIntroEntry(examType: ExamDisplayType, part: SectionPart | null | undefined): boolean {
  if (examType === "TOEIC") {
    return true;
  }
  if (examType === "TOEFL" || examType === "IELTS") {
    return partHasScopeIntro(part);
  }
  return false;
}