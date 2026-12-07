import { Box, Stack, Text } from "@mantine/core";
import { useEffect, useState, type ReactNode } from "react";
import type { AnswerData, ContentItem, Doc, Question } from "@/entities/question/types";
import type { QuestionNumberFormat, SectionType } from "@/entities/test/types";
import { publicView } from "@/features/question-types/content";
import { blockItems, contentItemFilled } from "@/features/question-types/content/contentItems";
import { ContentFeedView } from "@/features/question-types/content/ContentFeedView";
import { instructionHasContent } from "@/features/question-types/content/instructionDoc";
import { passageFrameStyle, shouldFrameContentItems } from "@/features/question-types/content/passageFrame";
import { formatQuestionRange, questionSlotCount } from "@/features/question-types/numbering";
import { PromptView } from "@/features/question-types/prompt/PromptView";
import { QuestionPlayer } from "@/features/question-types/QuestionPlayer";
import { isSpeakingAutoFlow } from "@/features/test-taking/speakingAutoFlow";
import type { MaterialPreviewScope } from "@/features/test-builder/MaterialLivePreview";
import { filterBlockItemsWithoutGroupVisual } from "./resolveQuestionVisual";
import { ToeflElevatedInstruction } from "./ToeflElevatedInstruction";
import { toeflPageInstructionDoc } from "./toeflPageInstruction";
import { ToeflPreviewShell } from "./ToeflPreviewShell";
import {
  previewBlockStub,
  previewListenAudioItems,
  previewListenVisualItems,
  toeflBlockPreviewLayout,
  toeflRunnerQuestionPlayerFlags,
} from "./toeflPreviewPresentation";

type PreviewQuestion = {
  question: Question;
  startNumber: number;
};

type ToeflMaterialPreviewProps = {
  ariaLabel: string;
  title?: string;
  instructions: Doc;
  items: ContentItem[];
  questions?: PreviewQuestion[];
  numberFormat?: QuestionNumberFormat;
  previewScope?: MaterialPreviewScope;
  sectionType?: SectionType | null;
  speakingAutoFlow?: boolean | null;
};

type PassageItemsMode = "auto" | "visual" | "audio";

function ToeflPreviewPassageFeed({
  items,
  question,
  hideAudio = false,
  itemsMode = "auto",
}: {
  items: ContentItem[];
  question: Question | null;
  hideAudio?: boolean;
  itemsMode?: PassageItemsMode;
}) {
  const block = previewBlockStub(items);
  let feed = blockItems(block);
  if (itemsMode === "visual") {
    feed = feed.filter((item) => (item.kind === "image" || item.kind === "video") && contentItemFilled(item));
  } else if (itemsMode === "audio") {
    feed = feed.filter((item) => item.kind === "audio" && item.mediaId);
  }
  feed = filterBlockItemsWithoutGroupVisual(feed, block, question);
  if (!feed.some(contentItemFilled)) {
    return null;
  }
  return (
    <Box
      className="iba-test-copy"
      style={shouldFrameContentItems(feed, "TOEFL") ? passageFrameStyle : undefined}
    >
      <ContentFeedView items={feed} hideAudio={hideAudio} />
    </Box>
  );
}

function scopeMediaNode(items: ContentItem[]) {
  if (!items.some(contentItemFilled)) {
    return null;
  }
  return (
    <Box
      className="iba-test-copy"
      style={shouldFrameContentItems(items, "TOEFL") ? passageFrameStyle : undefined}
    >
      <ContentFeedView items={items} />
    </Box>
  );
}

export function ToeflMaterialPreview({
  ariaLabel,
  title = "",
  instructions,
  items,
  questions = [],
  numberFormat = "1",
  previewScope = "block",
  sectionType = null,
  speakingAutoFlow = null,
}: ToeflMaterialPreviewProps) {
  const blockPreview = previewScope === "block";
  const hasInstructions = instructionHasContent(instructions);
  const hasMedia = items.some(contentItemFilled);
  const hasTitle = Boolean(title?.trim());
  const hasQuestions = questions.length > 0;
  const empty = !hasTitle && !hasInstructions && !hasMedia && !hasQuestions;

  const [answers, setAnswers] = useState<Record<string, AnswerData>>({});
  const questionIds = questions.map((item) => item.question.id).join("|");

  useEffect(() => {
    setAnswers({});
  }, [questionIds]);

  const layout = toeflBlockPreviewLayout(items, questions.map((q) => q.question), sectionType);
  const primaryQuestion = questions[0]?.question ?? null;
  const speakingAuto = isSpeakingAutoFlow(
    "TOEFL",
    sectionType ? { sectionType, speakingAutoFlow } : undefined,
    questions.map((item) => item.question),
  );
  const speakingPreviewStatic = speakingAuto;

  const inBlockContext = layout.inBlockContext;
  const topBlockInstructionDoc =
    inBlockContext && hasInstructions
      ? toeflPageInstructionDoc({
        blockInstructions: instructions,
        blockItems: items,
        inBlockContext: true,
      })
      : null;

  const questionNodes = questions.map(({ question, startNumber }) => {
    const count = questionSlotCount(question, "TOEFL");
    const elevatedDoc = toeflPageInstructionDoc({
      blockInstructions: instructions,
      blockItems: items,
      question,
      inBlockContext,
      questionPage: true,
    });
    const elevated = elevatedDoc != null;
    const showElevatedHere = elevated && !topBlockInstructionDoc;
    const readingTotal = typeof question.settings.readingSeconds === "number" && question.settings.readingSeconds > 0
      ? question.settings.readingSeconds
      : 0;
    return (
      <Stack key={question.id} gap="xs">
        {showElevatedHere && elevatedDoc ? <ToeflElevatedInstruction doc={elevatedDoc} /> : null}
        <QuestionPlayer
          question={publicView(question)}
          kicker={formatQuestionRange(startNumber, count, numberFormat)}
          answer={answers[question.id] ?? {}}
          onAnswer={(answer) => setAnswers((prev) => ({ ...prev, [question.id]: answer }))}
          startNumber={startNumber}
          numberFormat={numberFormat}
          examType="TOEFL"
          hideQuestionsHeading={false}
          hideInstructions={elevated}
          hideTaskAudio={layout.hideTaskAudioOnQuestions}
          speakingAutoFlow={speakingAuto}
          speakingPreviewStatic={speakingPreviewStatic}
          speakingPromptReady={!speakingPreviewStatic || readingTotal <= 0}
          speakingReadingRemaining={
            speakingPreviewStatic && readingTotal > 0 ? readingTotal : undefined
          }
          {...toeflRunnerQuestionPlayerFlags}
        />
      </Stack>
    );
  });

  const questionStack = hasQuestions ? (
    <Stack gap="md" className="runner-question-pane">
      {questionNodes}
    </Stack>
  ) : null;

  const blockElevatedTop = topBlockInstructionDoc ? (
    <ToeflElevatedInstruction doc={topBlockInstructionDoc} />
  ) : null;

  const blockInstructionFallback = hasInstructions && !topBlockInstructionDoc ? (
    <ToeflElevatedInstruction
      doc={instructions}
      pageLead={!layout.audioGroupListenOnly}
    />
  ) : null;

  const scopeTitle = hasTitle ? (
    <Text
      fw={700}
      ta="center"
      style={{ fontSize: "var(--type-h5-size)", lineHeight: "var(--type-h5-line)" }}
    >
      {title.trim()}
    </Text>
  ) : null;

  const scopeIntroBody = (
    <Stack gap="xl" w="100%" align="stretch">
      {scopeTitle}
      {hasInstructions ? (
        <Box className="iba-test-copy" style={{ fontSize: "var(--type-body, 1rem)", fontWeight: 500 }}>
          <PromptView doc={instructions} />
        </Box>
      ) : null}
      {scopeMediaNode(items)}
    </Stack>
  );

  let body: ReactNode;

  if (!blockPreview) {
    body = scopeIntroBody;
  } else if (layout.audioGroupListenOnly) {
    const visualItems = previewListenVisualItems(items);
    const audioItems = previewListenAudioItems(items);
  const listenSplit = visualItems.length > 0;
    body = listenSplit ? (
      <>
        {blockElevatedTop ?? blockInstructionFallback}
        <Box
          className={layout.splitGroupListen ? "runner-question-split" : undefined}
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
            gap: "var(--mantine-spacing-md)",
            alignItems: "start",
            width: "100%",
          }}
        >
          <Box className="runner-group-passage">
            <ToeflPreviewPassageFeed items={visualItems} question={null} itemsMode="visual" />
          </Box>
          <Stack gap="sm" w="100%">
            {audioItems.length > 0 ? (
              <Box style={shouldFrameContentItems(audioItems, "TOEFL") ? passageFrameStyle : undefined}>
                <ContentFeedView items={audioItems} />
              </Box>
            ) : null}
          </Stack>
        </Box>
      </>
    ) : (
      <Stack gap="sm" w="100%">
        {blockElevatedTop ?? blockInstructionFallback}
        <ToeflPreviewPassageFeed items={items} question={null} />
      </Stack>
    );
  } else if (layout.splitWorkspace || layout.splitGroupListen) {
    const splitClass = layout.stackSplitLayout
      ? "runner-question-split runner-question-split--stacked"
      : "runner-question-split";
    body = (
      <>
        {blockElevatedTop ?? blockInstructionFallback}
        <Box
          className={splitClass}
          style={{
            display: layout.stackSplitLayout ? "flex" : "grid",
            flexDirection: layout.stackSplitLayout ? "column" : undefined,
            gridTemplateColumns: layout.stackSplitLayout ? undefined : "minmax(0, 1fr) minmax(0, 1fr)",
            gap: "var(--mantine-spacing-md)",
            alignItems: layout.stackSplitLayout ? "stretch" : "start",
            width: "100%",
            ...(layout.stackSplitLayout
              ? {}
              : {}),
          }}
        >
          <Box
            className="runner-group-passage"
            style={
              layout.stackSplitLayout
                ? { flex: "none", maxHeight: "min(50vh, 520px)" }
                : undefined
            }
          >
            <ToeflPreviewPassageFeed
              items={items}
              question={primaryQuestion}
              hideAudio={blockPreview}
              itemsMode={layout.splitGroupListen ? "visual" : "auto"}
            />
          </Box>
          {questionStack}
        </Box>
      </>
    );
  } else if (layout.centeredQuestionPane) {
    body = (
      <>
        {blockElevatedTop ?? blockInstructionFallback}
        {!layout.splitWorkspace && hasMedia ? (
          <ToeflPreviewPassageFeed items={items} question={primaryQuestion} hideAudio={blockPreview} />
        ) : null}
        <Box
          style={{
            display: "flex",
            justifyContent: "center",
            width: "100%",
          }}
        >
          <Box
            className="runner-question-pane runner-question-pane--centered"
            style={{
              width: "100%",
              maxWidth: "var(--runner-toefl-centered-pane-max)",
            }}
          >
            {questionStack}
          </Box>
        </Box>
      </>
    );
  } else {
    body = (
      <Stack gap="md" w="100%">
        {blockElevatedTop ?? blockInstructionFallback}
        <ToeflPreviewPassageFeed items={items} question={primaryQuestion} hideAudio={blockPreview} />
        {questionStack}
      </Stack>
    );
  }

  return (
    <ToeflPreviewShell ariaLabel={ariaLabel}>
      {body}
      {empty ? (
        <Text size="sm" c="dimmed" fw={500}>
          Пока нечего показать участнику
        </Text>
      ) : null}
    </ToeflPreviewShell>
  );
}