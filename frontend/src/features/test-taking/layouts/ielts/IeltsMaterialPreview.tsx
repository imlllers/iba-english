import { Box, Stack, Text } from "@mantine/core";
import { useEffect, useState, type ReactNode } from "react";
import type { AnswerData, ContentItem, Doc, Question } from "@/entities/question/types";
import type { QuestionNumberFormat, SectionType } from "@/entities/test/types";
import { publicView } from "@/features/question-types/content";
import { contentItemFilled } from "@/features/question-types/content/contentItems";
import { ContentFeedView } from "@/features/question-types/content/ContentFeedView";
import { instructionHasContent } from "@/features/question-types/content/instructionDoc";
import { formatQuestionRange, ownQuestionsHeading, questionSlotCount } from "@/features/question-types/numbering";
import { QuestionPlayer } from "@/features/question-types/QuestionPlayer";
import { isSpeakingAutoFlow } from "@/features/test-taking/speakingAutoFlow";
import type { MaterialPreviewScope } from "@/features/test-builder/MaterialLivePreview";
import { IeltsBlockPanel } from "./IeltsBlockPanel";
import { IeltsPreviewShell } from "./IeltsPreviewShell";
import { IeltsScopeHeading } from "./IeltsScopeHeading";
import {
  feedHasSideContent,
  ieltsRunnerQuestionPlayerFlags,
  withoutAudio,
} from "./ieltsPreviewPresentation";

type PreviewQuestion = {
  question: Question;
  startNumber: number;
};

type IeltsMaterialPreviewProps = {
  ariaLabel: string;
  title?: string;
  sectionTitle?: string;
  sectionInstructions?: Doc;
  sectionItems?: ContentItem[];
  instructions: Doc;
  items: ContentItem[];
  questions?: PreviewQuestion[];
  numberFormat?: QuestionNumberFormat;
  previewScope?: MaterialPreviewScope;
  sectionType?: SectionType | null;
  speakingAutoFlow?: boolean | null;
};

function sideFeedNode(feed: ContentItem[]) {
  if (!feedHasSideContent(feed)) {
    return null;
  }
  return (
    <Box className="iba-test-copy" style={{ fontSize: "var(--type-body, 1rem)", fontWeight: 500 }}>
      <ContentFeedView items={feed} />
    </Box>
  );
}

export function IeltsMaterialPreview({
  ariaLabel,
  title = "",
  sectionTitle = "",
  sectionInstructions,
  sectionItems = [],
  instructions,
  items,
  questions = [],
  numberFormat = "1",
  previewScope = "block",
  sectionType = null,
  speakingAutoFlow = null,
}: IeltsMaterialPreviewProps) {
  const hasInstructions = instructionHasContent(instructions);
  const hasSectionInstr = sectionInstructions ? instructionHasContent(sectionInstructions) : false;
  const scopeItemsNoAudio = withoutAudio(items);
  const sectionFeedNoAudio = withoutAudio(sectionItems);
  const hasMedia = scopeItemsNoAudio.some(contentItemFilled) || sectionFeedNoAudio.some(contentItemFilled);
  const hasTitle = Boolean(title?.trim());
  const hasQuestions = questions.length > 0;
  const groupTitle = title?.trim() ?? "";
  const empty = !hasTitle && !hasInstructions && !hasSectionInstr && !hasMedia && !hasQuestions
    && !sectionTitle.trim();

  const [answers, setAnswers] = useState<Record<string, AnswerData>>({});
  const questionIds = questions.map((item) => item.question.id).join("|");

  useEffect(() => {
    setAnswers({});
  }, [questionIds]);

  const speakingAuto = isSpeakingAutoFlow(
    "IELTS",
    sectionType ? { sectionType, speakingAutoFlow } : undefined,
    questions.map((item) => item.question),
  );

  const questionNodes = questions.map(({ question, startNumber }) => {
    const count = questionSlotCount(question, "IELTS");
    const ownHeading = ownQuestionsHeading(question, startNumber, "IELTS");
    const hideGroupHeading = Boolean(groupTitle && ownHeading === groupTitle);
    const readingTotal = typeof question.settings.readingSeconds === "number" && question.settings.readingSeconds > 0
      ? question.settings.readingSeconds
      : 0;
    return (
      <Stack key={question.id} gap="xs">
        <QuestionPlayer
          question={publicView(question)}
          kicker={formatQuestionRange(startNumber, count, numberFormat)}
          answer={answers[question.id] ?? {}}
          onAnswer={(answer) => setAnswers((prev) => ({ ...prev, [question.id]: answer }))}
          startNumber={startNumber}
          numberFormat={numberFormat}
          examType="IELTS"
          hideQuestionsHeading={hideGroupHeading}
          speakingAutoFlow={speakingAuto}
          speakingPromptReady={!speakingAuto || readingTotal <= 0}
          speakingReadingRemaining={speakingAuto && readingTotal > 0 ? readingTotal : undefined}
          {...ieltsRunnerQuestionPlayerFlags}
        />
      </Stack>
    );
  });

  const questionStack = hasQuestions ? (
    <Stack gap="md">{questionNodes}</Stack>
  ) : null;

  const scopeHeadingForPart = previewScope === "part" ? (
    <IeltsScopeHeading
      sectionTitle={sectionTitle.trim() || title.trim()}
      partTitle={sectionTitle.trim() ? title.trim() : null}
      sectionInstructions={hasSectionInstr ? sectionInstructions : null}
      partInstructions={hasInstructions ? instructions : null}
    />
  ) : previewScope === "section" ? (
    <IeltsScopeHeading
      sectionTitle={title.trim()}
      sectionInstructions={hasInstructions ? instructions : null}
    />
  ) : null;

  const splitSide = (
    <Stack gap="md">
      {previewScope === "part" ? sideFeedNode(sectionFeedNoAudio) : null}
      {previewScope === "section" || previewScope === "part" ? sideFeedNode(scopeItemsNoAudio) : null}
    </Stack>
  );

  const splitWorkspace = previewScope !== "block"
    && (feedHasSideContent(sectionFeedNoAudio) || feedHasSideContent(scopeItemsNoAudio))
    && (hasQuestions || previewScope === "section" || previewScope === "part");

  let body: ReactNode;

  if (previewScope === "block") {
    body = (
      <Stack gap={8}>
        {groupTitle ? (
          <Text fw={700} className="iba-test-copy" style={{ fontSize: "var(--type-body, 1rem)", lineHeight: "inherit" }}>
            {groupTitle}
          </Text>
        ) : null}
        <IeltsBlockPanel
          instructions={hasInstructions ? instructions : null}
          items={items}
          examType="IELTS"
        />
        {questionStack}
      </Stack>
    );
  } else if (splitWorkspace && hasQuestions) {
    body = (
      <Box
        className="runner-workspace-split"
        style={{
          display: "grid",
          gridTemplateColumns: "var(--runner-ielts-split-columns)",
          gap: "var(--runner-toeic-column-gap)",
          alignItems: "start",
          width: "100%",
        }}
      >
        <Box className="runner-reading">{splitSide}</Box>
        <Stack gap={8} className="runner-questions" style={{ minWidth: 0 }}>
          {scopeHeadingForPart}
          {questionStack}
        </Stack>
      </Box>
    );
  } else if (splitWorkspace) {
    body = (
      <Box
        className="runner-workspace-split"
        style={{
          display: "grid",
          gridTemplateColumns: "var(--runner-ielts-split-columns)",
          gap: "var(--runner-toeic-column-gap)",
          alignItems: "start",
          width: "100%",
        }}
      >
        <Box className="runner-reading">{splitSide}</Box>
        <Stack gap={8} className="runner-questions" style={{ minWidth: 0 }}>
          {scopeHeadingForPart}
        </Stack>
      </Box>
    );
  } else {
    body = (
      <Stack gap={8}>
        {scopeHeadingForPart}
        {splitSide}
        {questionStack}
      </Stack>
    );
  }

  return (
    <IeltsPreviewShell ariaLabel={ariaLabel}>
      {body}
      {empty ? (
        <Text size="sm" c="dimmed" fw={500}>
          Пока нечего показать участнику
        </Text>
      ) : null}
    </IeltsPreviewShell>
  );
}