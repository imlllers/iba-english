import type { ContentItem, PublicQuestion } from "@/entities/question/types";
import type { MaterialBlock, PublicTest } from "@/entities/test/types";
import { blockItems, contentItemFilled, questionItems, scopeItems } from "@/features/question-types/content/contentItems";

function itemsHavePlayback(items: ContentItem[]) {
  return items.some((item) => (item.kind === "audio" || item.kind === "video") && contentItemFilled(item));
}

function blockHasPlayback(block: MaterialBlock) {
  return itemsHavePlayback(blockItems(block));
}

function questionHasPlayback(question: PublicQuestion) {
  return itemsHavePlayback(questionItems(question));
}

export function testNeedsPlaybackCheck(test: Pick<PublicTest, "sections">) {
  return test.sections.some((section) => {
    if (itemsHavePlayback(scopeItems(section))) {
      return true;
    }
    if ((section.parts ?? []).some((part) => {
      if (itemsHavePlayback(scopeItems(part))) {
        return true;
      }
      return (part.example?.blocks ?? []).some((block) => block.kind === "audio" && Boolean(block.mediaId));
    })) {
      return true;
    }
    if ((section.materialBlocks ?? []).some(blockHasPlayback)) {
      return true;
    }
    return section.questions.some(questionHasPlayback);
  });
}

export function testNeedsMicrophoneCheck(test: Pick<PublicTest, "sections">) {
  return test.sections.some((section) => section.questions.some((question) => question.type === "SPEAKING_RECORDING"));
}

export function equipmentCheckForTest(test: Pick<PublicTest, "sections">) {
  return {
    checkPlayback: testNeedsPlaybackCheck(test),
    checkMicrophone: testNeedsMicrophoneCheck(test),
  };
}
