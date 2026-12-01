import { Stack, Textarea } from "@mantine/core";
import type { Question } from "@/entities/question/types";
import type { ExamDisplayType } from "@/entities/test/types";
import { SettingsSectionTitle } from "@/shared/ui/SettingsSectionTitle";
import { ContentFeedEditor } from "./content/ContentFeedEditor";
import { contentItemFilled, questionItems, questionPatch } from "./content/contentItems";
import { ENGINES } from "./engines";
import { MatchingQuestionHeading, MatchingQuestionsList } from "./engines/matching/MatchingQuestionsEditor";
import { engineOf } from "./registry";
import { InstructionsField } from "./widgets/InstructionsField";

type QuestionEditorProps = {
  question: Question;
  update: (patch: Partial<Question>) => void;
  startNumber?: number;
  examType?: ExamDisplayType;
  errorExplanationsEnabled?: boolean;
};

export function QuestionEditor({
  question,
  update,
  startNumber = 1,
  examType = "CUSTOM",
  errorExplanationsEnabled = false,
}: QuestionEditorProps) {
  const engine = engineOf(question.type);
  const ui = ENGINES[engine];
  const Content = ui.Content;
  const Answers = ui.Answers;
  const matching = engine === "MATCHING";
  const feedItems = matching
    ? questionItems(question).filter((item) => {
        if (item.kind !== "text") return true;
        const listed = question.settings.content?.some((entry) => entry.id === item.id && entry.kind === "text");
        return listed || contentItemFilled(item);
      })
    : questionItems(question);

  return (
    <Stack gap="sm" component="article">
      <ContentFeedEditor
        title="Вопрос"
        titleSize="lg"
        items={feedItems}
        allowedKinds={matching ? ["text", "audio", "video", "image"] : undefined}
        addToolbarAfterBefore={matching}
        afterItems={matching ? <MatchingQuestionsList question={question} update={update} startNumber={startNumber} /> : undefined}
        prompt={matching
          ? { mode: ui.prompt, numberBlanks: false, startNumber }
          : {
          mode: ui.prompt,
          numberBlanks: true,
          startNumber,
          label: question.type === "SENTENCE_GAPS"
            ? "Предложения"
            : question.type === "SENTENCE_ERRORS"
              ? "Предложение"
              : question.type === "TEXT_ERRORS"
                ? "Текст с ошибками"
                : engine === "INLINE"
                  ? "Пропуски в общем тексте"
                  : undefined,
        }}
        promptRequired={
          engine !== "WRITTEN"
          && engine !== "SPEAKING"
          && engine !== "CHOICE"
          && engine !== "MULTI_CHOICE"
          && engine !== "MATCHING"
          && engine !== "ORDERING"
        }
        beforeItems={(
          <Stack gap="md">
            <InstructionsField
              value={question.settings.instructions}
              onChange={(doc) => {
                update({
                  settings: {
                    ...question.settings,
                    instructions: doc,
                  },
                });
              }}
            />
            {matching ? <MatchingQuestionHeading question={question} update={update} startNumber={startNumber} /> : null}
          </Stack>
        )}
        onChange={(items) => update(questionPatch(items, question.settings))}
      />
      <Stack gap="md" component="section" aria-labelledby={`body-${question.id}`}>
        <SettingsSectionTitle id={`body-${question.id}`}>Ответ</SettingsSectionTitle>
        {Content ? <Content question={question} update={update} startNumber={startNumber} examType={examType} /> : null}
        <Answers question={question} update={update} part="body" startNumber={startNumber} examType={examType} />
        {errorExplanationsEnabled ? (
          <Textarea
            label="Пояснение при ошибке"
            minRows={2}
            maxLength={2000}
            value={question.settings.errorExplanation ?? ""}
            onChange={(event) => {
              update({
                settings: {
                  ...question.settings,
                  errorExplanation: event.currentTarget.value,
                },
              });
            }}
          />
        ) : null}
      </Stack>
    </Stack>
  );
}
