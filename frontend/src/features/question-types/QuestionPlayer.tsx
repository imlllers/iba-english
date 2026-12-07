import { Box, Stack, Text } from "@mantine/core";
import type { AnswerData, MatchingOptions, PublicQuestion } from "@/entities/question/types";
import type { ExamDisplayType, QuestionNumberFormat } from "@/entities/test/types";
import { ENGINES } from "./engines";
import { ContentFeedView, type ExamAudioBinding } from "./content/ContentFeedView";
import { contentItemFilled, questionItems, promptItemId } from "./content/contentItems";
import { instructionHasContent, toInstructionDoc } from "./content/instructionDoc";
import { docIsOnlyTable, docWithoutTables, docWithTablesOnly, passageFrameStyle } from "./content/passageFrame";
import { useMedia } from "./media/MediaContext";
import { ownQuestionsHeading, questionNumbersVisible, questionSlotCount } from "./numbering";
import { PromptView } from "./prompt/PromptView";
import { questionHasTaskVideo } from "@/features/test-taking/layouts/toefl/questionTaskVideo";
import { RunnerScrollPane } from "@/features/test-taking/RunnerScrollPane";
import { engineOf } from "./registry";

type QuestionPlayerProps = {
  question: PublicQuestion;
  kicker: string;
  answer: AnswerData;
  onAnswer?: (answer: AnswerData) => void;
  readOnly?: boolean;
  startNumber?: number;
  numberFormat?: QuestionNumberFormat;
  examType?: ExamDisplayType;
  examAudio?: ExamAudioBinding;
  hideQuestionsHeading?: boolean;
  hideAnswer?: boolean;
  hideBlankNumbers?: boolean;
  parenLetters?: boolean;
  headingBelowInstructions?: boolean;
  plainPrompt?: boolean;
  hideInstructions?: boolean;
  hideTaskAudio?: boolean;
  hideWordCount?: boolean;
  showWordCountToggle?: boolean;
  onToggleWordCount?: () => void;
  speakingAutoFlow?: boolean;
  speakingPreviewStatic?: boolean;
  speakingPromptReady?: boolean;
  speakingReadingRemaining?: number;
  onSpeakingComplete?: () => void;
  autoPlayTaskVideo?: boolean;
  listeningContentGate?: boolean;
  teacherReview?: boolean;
  demoMode?: boolean;
  toeicGroupPane?: boolean;
  questionBlockHeading?: string;
};

export function QuestionPlayer({
  question,
  kicker,
  answer,
  onAnswer,
  readOnly = false,
  startNumber = 1,
  numberFormat = "1",
  examType = "CUSTOM",
  examAudio,
  hideQuestionsHeading = false,
  hideAnswer = false,
  hideBlankNumbers = examType === "TOEFL",
  parenLetters = examType === "TOEFL" || examType === "TOEIC",
  headingBelowInstructions = examType === "TOEFL",
  plainPrompt = examType === "TOEFL" && engineOf(question.type) === "WRITTEN",
  hideInstructions = false,
  hideTaskAudio = false,
  hideWordCount = false,
  showWordCountToggle = false,
  onToggleWordCount,
  speakingAutoFlow = false,
  speakingPreviewStatic = false,
  speakingPromptReady = true,
  speakingReadingRemaining,
  onSpeakingComplete,
  autoPlayTaskVideo = false,
  listeningContentGate = false,
  teacherReview = false,
  demoMode = false,
  toeicGroupPane = false,
  questionBlockHeading,
}: QuestionPlayerProps) {
  const engine = engineOf(question.type);
  const ui = ENGINES[engine];
  const Player = ui.Player;
  const isMatching = engine === "MATCHING";
  const matchingOpts = isMatching ? (question.options as MatchingOptions) : null;
  const matchingLeftTitle = matchingOpts?.leftTitle?.trim() ?? "";
  const media = useMedia();
  const items = questionItems(question);
  const instructions = toInstructionDoc(question.settings.instructions);
  const showPrompt = ui.showPrompt !== false;
  const hasPromptText = showPrompt && instructionHasContent(question.promptContent);
  const sharedPassage = question.type === "GAPPED_TEXT" || question.type === "TEXT_ERRORS";
  const slotCount = questionSlotCount(question, examType);
  const multiSelectRange = question.type === "MULTIPLE_SELECT" && slotCount > 1;
  const speakingQuestion = engineOf(question.type) === "SPEAKING";
  const stackedSpeakingExam = examType === "TOEFL" || examType === "TOEIC";
  const stackedSpeakingTask = stackedSpeakingExam && speakingQuestion && speakingAutoFlow && !teacherReview;
  const hasVisualTaskMedia = items.some(
    (item) => (item.kind === "image" || item.kind === "video") && contentItemFilled(item),
  );
  const toeicTaskWithBlockHeading = examType === "TOEIC"
    && !teacherReview
    && !toeicGroupPane
    && Boolean(questionBlockHeading);
  const writtenQuestion = engineOf(question.type) === "WRITTEN";
  const toeicPictureTaskStack = toeicTaskWithBlockHeading
    && !speakingQuestion
    && hasVisualTaskMedia;
  const toeicWritingVisualSplit = toeicPictureTaskStack && writtenQuestion;
  const showQuestionNumbers = questionNumbersVisible(numberFormat);
  const hideSideKicker =
    !showQuestionNumbers
    || (examType === "IELTS" && writtenQuestion)
    || stackedSpeakingTask
    || toeicTaskWithBlockHeading
    || plainPrompt
    || (sharedPassage && !(examType === "CUSTOM" && question.type === "TEXT_ERRORS"))
    || multiSelectRange
    || (question.type === "MATCHING" && examType !== "CUSTOM")
    || question.type === "SENTENCE_GAPS";
  const suppressQuestionsHeading = hideQuestionsHeading || !showQuestionNumbers;
  const questionsHeading = suppressQuestionsHeading ? null : ownQuestionsHeading(question, startNumber, examType);
  const kickerLabel = `${kicker}${question.required ? "" : " · optional"}`;
  const kickerNode = (
    <span id={`q-${question.id}`} className="question-kicker">
      {kickerLabel}
    </span>
  );
  const toeflSpeakingVideoStack = stackedSpeakingExam
    && speakingQuestion
    && speakingAutoFlow
    && questionHasTaskVideo(question);
  const taskVisualSplit = !teacherReview
    && (examType === "TOEFL" || examType === "TOEIC")
    && !toeflSpeakingVideoStack
    && !stackedSpeakingTask
    && !toeicTaskWithBlockHeading
    && !toeicPictureTaskStack
    && hasVisualTaskMedia;
  const toeicCenteredTask = examType === "TOEIC"
    && !teacherReview
    && !taskVisualSplit
    && !toeicWritingVisualSplit
    && !toeicGroupPane;
  const visualTaskItems = (taskVisualSplit || toeicWritingVisualSplit)
    ? items.filter((item) => (item.kind === "image" || item.kind === "video") && contentItemFilled(item))
    : [];
  const bodyTaskItems = (() => {
    let body = items;
    if (toeflSpeakingVideoStack) {
      body = body.filter((item) => item.kind !== "video");
    } else if (taskVisualSplit) {
      body = body.filter((item) => item.kind !== "image" && item.kind !== "video");
    }
    if (stackedSpeakingTask && examType === "TOEIC") {
      body = body.filter((item) => {
        if (item.kind === "audio" && item.mediaId) {
          return false;
        }
        if (item.kind === "video" && contentItemFilled(item)) {
          return false;
        }
        return true;
      });
    }
    return body;
  })();
  const hideSpeakingPromptInFeed = stackedSpeakingTask && examType === "TOEIC";
  const gatedBodyItems = listeningContentGate
    ? bodyTaskItems.filter((item) => (item.kind === "audio" && item.mediaId)
      || ((item.kind === "image" || item.kind === "video") && contentItemFilled(item)))
    : bodyTaskItems;
  const showPromptText = !listeningContentGate && hasPromptText;
  const promptTextItemId = promptItemId(items);
  const toeicWrittenLeftStimulusItems = toeicCenteredTask && writtenQuestion
    ? gatedBodyItems.filter((item) => {
      if (!contentItemFilled(item)) {
        return false;
      }
      if (item.id !== promptTextItemId) {
        return true;
      }
      if (item.kind === "text") {
        const doc = item.doc ?? question.promptContent;
        return docIsOnlyTable(doc);
      }
      return false;
    })
    : [];
  const toeicPromptTableDoc = toeicCenteredTask && writtenQuestion && showPromptText
    ? docWithTablesOnly(question.promptContent)
    : null;
  const toeicWrittenStimulusSplit = toeicCenteredTask && writtenQuestion
    && (toeicWrittenLeftStimulusItems.length > 0 || Boolean(toeicPromptTableDoc));
  const toeicWrittenTaskDirectionsDoc = toeicWrittenStimulusSplit
    ? (instructionHasContent(instructions)
      ? instructions
      : showPromptText && !docIsOnlyTable(question.promptContent)
        ? (docWithoutTables(question.promptContent) ?? question.promptContent)
        : null)
    : null;
  const suppressQuestionInstructions = toeicWrittenStimulusSplit
    && Boolean(toeicWrittenTaskDirectionsDoc)
    && instructionHasContent(instructions);
  const writtenPromptAboveAnswer = writtenQuestion && showPromptText && !toeicWrittenStimulusSplit
    && (examType === "TOEFL" || toeicCenteredTask);
  const stimulusFeedItems = writtenPromptAboveAnswer
    ? gatedBodyItems.filter((item) => item.id !== promptTextItemId)
    : gatedBodyItems;
  const writtenStimulusFeedItems = writtenQuestion
    ? gatedBodyItems.filter((item) => item.id !== promptTextItemId)
    : stimulusFeedItems;
  const writtenAnswerSplit = writtenQuestion
    && examType !== "TOEFL"
    && examType !== "CUSTOM"
    && !teacherReview
    && !hideAnswer
    && !listeningContentGate
    && !toeicWritingVisualSplit
    && !taskVisualSplit
    && !toeicWrittenStimulusSplit;
  const writtenSplitGrid = {
    display: "grid",
    gridTemplateColumns: "var(--runner-ielts-split-columns, minmax(0, 1fr) minmax(0, 1fr))",
    gap: "var(--runner-toeic-column-gap)",
    alignItems: "stretch",
    flex: 1,
    minHeight: 0,
    width: "100%",
    height: "100%",
    overflow: "hidden",
  } as const;
  const writtenScrollPaneStyle = {
    minHeight: 0,
    height: "100%",
    alignSelf: "stretch",
    overflow: "hidden",
  } as const;
  const toeicWritingSplitGrid = {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
    gap: "var(--runner-toeic-column-gap)",
    alignItems: "start",
    width: "100%",
  } as const;
  const renderPrompt = () => (showPromptText ? (
    hideSideKicker ? (
      stackedSpeakingExam && speakingQuestion ? (
        <Box className="question-prompt-row">
          <PromptView doc={question.promptContent} />
        </Box>
      ) : toeicPictureTaskStack ? (
        <Box className="question-prompt-row" ta="center">
          <PromptView doc={question.promptContent} />
        </Box>
      ) : examType === "TOEFL" || examType === "CUSTOM" ? (
        <Box className="question-prompt-row">
          <PromptView doc={question.promptContent} />
        </Box>
      ) : (
        <PromptView doc={question.promptContent} />
      )
    ) : (
      <Box className="question-prompt-row">
        {kickerNode}
        <Box className="question-side__body">
          <PromptView doc={question.promptContent} />
        </Box>
      </Box>
    )
  ) : null);
  const hideBlankNumbersForPlayer = (() => {
    if (question.type !== "GAPPED_TEXT") {
      return hideBlankNumbers;
    }
    if (examType === "IELTS") {
      return false;
    }
    if (examType === "TOEFL" || examType === "TOEIC") {
      return true;
    }
    return hideBlankNumbers;
  })();

  const contentFeed = (feedItems: typeof items) => (
    <ContentFeedView
      items={feedItems}
      promptId={promptItemId(items)}
      renderPrompt={renderPrompt}
      playbackLimit={question.settings.playbackLimit ?? 0}
      playbackKey={media.playbackScope ? `iba-plays:${media.playbackScope}:${question.id}` : undefined}
      examAudio={examAudio}
      hideAudio={hideTaskAudio || teacherReview || hideSpeakingPromptInFeed}
      autoPlayVideo={autoPlayTaskVideo}
      hideVideoControls={stackedSpeakingExam && speakingAutoFlow && !teacherReview}
      teacherReview={teacherReview}
    />
  );
  const player = (
    <Player
      question={question}
      answer={answer ?? {}}
      onAnswer={onAnswer ?? (() => undefined)}
      readOnly={readOnly || !onAnswer}
      startNumber={startNumber}
      numberFormat={numberFormat}
      examType={examType}
      hideBlankNumbers={hideBlankNumbersForPlayer}
      parenLetters={parenLetters}
      hideWordCount={hideWordCount}
      showWordCountToggle={showWordCountToggle}
      onToggleWordCount={onToggleWordCount}
      demoMode={demoMode}
      hideLeftTitle={isMatching}
      {...(isMatching ? { showBank: false, showStatements: true } : {})}
      {...(writtenAnswerSplit ? { answerPaneSplit: true } : {})}
      {...(engineOf(question.type) === "SPEAKING" ? {
        autoFlow: speakingAutoFlow,
        speakingPreviewStatic,
        promptAudioReady: speakingPromptReady,
        promptAudioInFeed: !hideTaskAudio && !hideSpeakingPromptInFeed,
        speakingReadingRemaining,
        onComplete: onSpeakingComplete,
        examAudio,
        media,
      } : {})}
    />
  );
  const toeicWrittenAnswerStack = toeicWrittenStimulusSplit ? (
    <Stack gap="calc(var(--mantine-spacing-md) / 2)" w="100%">
      {toeicWrittenTaskDirectionsDoc ? (
        <Box className="question-prompt-row">
          <PromptView doc={toeicWrittenTaskDirectionsDoc} />
        </Box>
      ) : null}
      {player}
    </Stack>
  ) : null;
  const toeicWrittenStimulusColumn = toeicWrittenStimulusSplit ? (
    <Stack gap="md" w="100%">
      {contentFeed(toeicWrittenLeftStimulusItems)}
      {toeicWrittenLeftStimulusItems.length === 0 && toeicPromptTableDoc ? (
        <PromptView doc={toeicPromptTableDoc} />
      ) : null}
    </Stack>
  ) : null;
  const answerNode = hideAnswer || listeningContentGate ? null : hideSideKicker ? (
    <Box className="question-answer">
      <Text id={`q-${question.id}`} className="sr-only question-kicker">{kickerLabel}</Text>
      {toeicWrittenAnswerStack ?? (writtenPromptAboveAnswer ? (
        <Stack gap="calc(var(--mantine-spacing-md) / 2)" w="100%">
          <Box className="question-prompt-row">
            <PromptView doc={question.promptContent} />
          </Box>
          {player}
        </Stack>
      ) : sharedPassage && examType !== "TOEFL" && instructionHasContent(question.promptContent) && !docIsOnlyTable(question.promptContent)
        ? <Box className="iba-passage-frame" style={passageFrameStyle}>{player}</Box>
        : player)}
    </Box>
  ) : hasPromptText ? (
    <Box className="question-answer question-answer-row">
      <span aria-hidden className="question-kicker question-kicker--ghost">
        {kickerLabel}
      </span>
      <Box className="question-side__body">{player}</Box>
    </Box>
  ) : (
    <Box className="question-answer question-answer-row">
      {kickerNode}
      <Box className="question-side__body">{player}</Box>
    </Box>
  );
  const matchingBankNode = isMatching && !teacherReview ? (
    <Player
      question={question}
      answer={answer ?? {}}
      onAnswer={onAnswer ?? (() => undefined)}
      readOnly={readOnly || !onAnswer}
      startNumber={startNumber}
      numberFormat={numberFormat}
      examType={examType}
      hideBlankNumbers={hideBlankNumbersForPlayer}
      parenLetters={parenLetters}
      demoMode={demoMode}
      showBank
      showStatements={false}
    />
  ) : null;
  const taskBody = isMatching ? (
    <Stack gap="calc(var(--mantine-spacing-md) / 2)" className="question-task-body">
      {matchingLeftTitle ? (
        <Text fw={700} ta="center" style={{ fontSize: "inherit", lineHeight: "inherit", width: "100%" }}>
          {matchingLeftTitle}
        </Text>
      ) : null}
      {contentFeed(stimulusFeedItems)}
      {answerNode}
    </Stack>
  ) : (
    <Stack gap="calc(var(--mantine-spacing-md) / 2)" className="question-task-body">
      {contentFeed(stimulusFeedItems)}
      {answerNode}
    </Stack>
  );
  return (
    <Stack
      gap="calc(var(--mantine-spacing-md) / 2)"
      component="article"
      aria-labelledby={`q-${question.id}`}
      data-exam={examType}
      data-question-type={question.type}
      className={`iba-test-copy${writtenAnswerSplit ? " iba-test-copy--written-split" : ""}`}
      style={{
        fontWeight: 500,
        fontSize: "var(--type-body, 1rem)",
        ...(writtenAnswerSplit ? { flex: 1, minHeight: 0, overflow: "hidden" } : {}),
      }}
    >
      {questionsHeading && !teacherReview && !headingBelowInstructions ? (
        <Text
          className="question-range-heading"
          fw={700}
          style={
            examType === "IELTS"
              ? { fontSize: "var(--type-text-1-size)", lineHeight: "var(--type-text-1-line)" }
              : { fontSize: "inherit", lineHeight: "inherit" }
          }
        >
          {questionsHeading}
        </Text>
      ) : null}
      {!hideInstructions && !suppressQuestionInstructions && instructionHasContent(instructions) ? (
        <Box className="question-instructions">
          <PromptView doc={instructions} />
        </Box>
      ) : null}
      {matchingBankNode ? <Box className="question-matching-bank">{matchingBankNode}</Box> : null}
      {questionsHeading && !teacherReview && headingBelowInstructions ? (
        <Text
          className="question-range-heading"
          fw={700}
          style={
            examType === "IELTS"
              ? { fontSize: "var(--type-text-1-size)", lineHeight: "var(--type-text-1-line)" }
              : { fontSize: "inherit", lineHeight: "inherit" }
          }
        >
          ({questionsHeading})
        </Text>
      ) : null}
      {questionBlockHeading && !teacherReview ? (
        <Text
          fw={700}
          ta={examType === "TOEIC" ? "center" : undefined}
          w={examType === "TOEIC" ? "100%" : undefined}
          mb={examType === "TOEIC" ? "md" : undefined}
          style={
            examType === "TOEIC"
              ? { fontSize: "var(--type-h6-size)", lineHeight: "var(--type-h6-line)" }
              : { fontSize: "inherit", lineHeight: "inherit" }
          }
        >
          {questionBlockHeading}
        </Text>
      ) : null}
      {toeicWritingVisualSplit ? (
        <Box
          className="runner-question-split runner-question-split--toeic-writing"
          data-task-visual-split=""
          style={toeicWritingSplitGrid}
        >
          <Box className="runner-question-split__media">
            <Stack gap="md" align="stretch">
              {contentFeed(visualTaskItems)}
              {showPromptText ? (
                <Box className="question-prompt-row" ta="center">
                  <PromptView doc={question.promptContent} />
                </Box>
              ) : null}
            </Stack>
          </Box>
          <Box className="runner-question-split__task">{answerNode}</Box>
        </Box>
      ) : taskVisualSplit ? (
        <Box
          className="runner-question-split"
          data-task-visual-split=""
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
            gap: "var(--mantine-spacing-md)",
            alignItems: "start",
            width: "100%",
          }}
        >
          <Box className="runner-question-split__media">{contentFeed(visualTaskItems)}</Box>
          <Box className="runner-question-split__task">{taskBody}</Box>
        </Box>
      ) : toeicWrittenStimulusSplit && toeicWrittenStimulusColumn && answerNode ? (
        <Box
          className="runner-question-split runner-question-split--toeic-writing"
          data-task-visual-split=""
          style={toeicWritingSplitGrid}
        >
          <Box className="runner-question-split__media">{toeicWrittenStimulusColumn}</Box>
          <Box className="runner-question-split__task">{answerNode}</Box>
        </Box>
      ) : writtenAnswerSplit ? (
        <Box
          className="runner-question-split runner-question-split--written runner-written-workspace"
          data-task-visual-split=""
          data-written-split=""
          style={writtenSplitGrid}
        >
          <RunnerScrollPane
            className="runner-question-split__stimulus runner-reading"
            variant="embed"
            style={writtenScrollPaneStyle}
          >
            <Stack gap="calc(var(--mantine-spacing-md) / 2)" w="100%">
              {showPromptText ? (
                <Box className="question-prompt-row" ta={examType === "TOEIC" ? "center" : undefined}>
                  <PromptView doc={question.promptContent} />
                </Box>
              ) : null}
              {contentFeed(writtenStimulusFeedItems)}
            </Stack>
          </RunnerScrollPane>
          <RunnerScrollPane
            className="runner-question-split__task runner-questions"
            variant="embed"
            style={writtenScrollPaneStyle}
          >
            {hideSideKicker ? (
              <Text id={`q-${question.id}`} className="sr-only">{kickerLabel}</Text>
            ) : null}
            {player}
          </RunnerScrollPane>
        </Box>
      ) : toeicCenteredTask ? (
        <Box w="100%" maw="var(--runner-toefl-centered-pane-max)" mx="auto" className="runner-toeic-centered-task">
          {taskBody}
        </Box>
      ) : (
        taskBody
      )}
    </Stack>
  );
}

export function isAnswered(question: PublicQuestion, answer: AnswerData | undefined) {
  if (!answer) {
    return false;
  }
  return ENGINES[engineOf(question.type)].answered(answer);
}
