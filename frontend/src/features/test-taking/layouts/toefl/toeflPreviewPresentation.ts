import type { ContentItem, Question } from "@/entities/question/types";
import type { MaterialBlock, SectionType } from "@/entities/test/types";
import { contentItemFilled } from "@/features/question-types/content/contentItems";
import { blockSideContentForQuestion } from "./resolveQuestionVisual";
import { previewBlockHasSideText, toeflFullWidthQuestionPane } from "./toeflPageInstruction";
import { blockHasAudio, blockHasVisualMedia } from "./toeflPages";

export const toeflRunnerQuestionPlayerFlags = {
  hideBlankNumbers: true,
  parenLetters: true,
  headingBelowInstructions: true,
} as const;

export function previewBlockStub(items: ContentItem[]): MaterialBlock {
  return {
    id: "preview-block",
    title: "",
    instructions: "",
    content: { type: "doc", content: [] },
    items,
    orderIndex: 0,
  };
}

export type ToeflBlockPreviewLayout = {
  audioGroupListenOnly: boolean;
  splitGroupListen: boolean;
  splitWorkspace: boolean;
  stackSplitLayout: boolean;
  centeredQuestionPane: boolean;
  inBlockContext: boolean;
  hideTaskAudioOnQuestions: boolean;
};

export function toeflBlockPreviewLayout(
  items: ContentItem[],
  questions: Question[],
  sectionType: SectionType | null,
): ToeflBlockPreviewLayout {
  const block = previewBlockStub(items);
  const hasQuestions = questions.length > 0;
  const blockAudio = blockHasAudio(block);
  const audioGroupListenOnly = blockAudio && questions.length > 1;
  const inBlockContext = !audioGroupListenOnly;
  const primaryQuestion = questions[0] ?? null;
  const blockPassageFilled = primaryQuestion
    ? blockSideContentForQuestion(block, primaryQuestion)
    : previewBlockHasSideText(items);
  const blockVisualFilled = blockHasVisualMedia(block);
  const splitGroupListen = audioGroupListenOnly && blockVisualFilled;
  const splitWorkspace = !audioGroupListenOnly && blockPassageFilled && hasQuestions;
  const speaking = sectionType === "SPEAKING";
  const useSplitLayout = splitWorkspace || splitGroupListen;
  const stackSplitLayout = useSplitLayout && speaking;
  const pageUsesFullWidthPane = questions.some(toeflFullWidthQuestionPane);
  const centeredQuestionPane = !audioGroupListenOnly
    && !blockPassageFilled
    && !pageUsesFullWidthPane
    && hasQuestions;

  return {
    audioGroupListenOnly,
    splitGroupListen,
    splitWorkspace,
    stackSplitLayout,
    centeredQuestionPane,
    inBlockContext,
    hideTaskAudioOnQuestions: blockAudio,
  };
}

export function previewListenVisualItems(items: ContentItem[]): ContentItem[] {
  return items.filter(
    (item) => (item.kind === "image" || item.kind === "video") && contentItemFilled(item),
  );
}

export function previewListenAudioItems(items: ContentItem[]): ContentItem[] {
  return items.filter((item) => item.kind === "audio" && item.mediaId);
}