import type { ContentItem } from "@/entities/question/types";
import { contentItemFilled } from "@/features/question-types/content/contentItems";

export function feedHasSideContent(items: ContentItem[]) {
  return items.some((item) => item.kind !== "audio" && contentItemFilled(item));
}

export function withoutAudio(items: ContentItem[]) {
  return items.filter((item) => item.kind !== "audio");
}

export function ieltsSidePreviewSplit(items: ContentItem[]) {
  return feedHasSideContent(withoutAudio(items));
}

export const ieltsRunnerQuestionPlayerFlags = {
  hideBlankNumbers: true,
  parenLetters: false,
} as const;