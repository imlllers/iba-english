import { Stack, TextInput } from "@mantine/core";
import type { Item, MatchingOptions, Question } from "@/entities/question/types";
import { matchingOptionChoiceLabel, matchingOptionLabelStyle } from "@/shared/lib/format";
import { newId } from "@/shared/lib/ids";
import { Select } from "@/shared/ui/Select";
import { ItemListEditor } from "../../widgets/ItemListEditor";
import { matchingAnswerSelectProps } from "./matchingLayout";

type MatchingQuestionsEditorProps = {
  question: Question;
  update: (patch: Partial<Question>) => void;
  startNumber?: number;
};

export function MatchingQuestionHeading({ question, update }: MatchingQuestionsEditorProps) {
  const options = question.options as MatchingOptions;
  const set = (patch: Partial<MatchingOptions>) => update({ options: { ...options, ...patch } });
  return (
    <TextInput
      label="Заголовок над вопросами"
      placeholder="При необходимости"
      value={options.leftTitle ?? ""}
      onChange={(event) => set({ leftTitle: event.currentTarget.value })}
    />
  );
}

export function MatchingQuestionsList({ question, update, startNumber = 1 }: MatchingQuestionsEditorProps) {
  const options = question.options as MatchingOptions;
  const pairs = (question.answerKey.pairs as Record<string, string>) ?? {};
  const labelStyle = matchingOptionLabelStyle(options.optionLabelStyle);

  const setLeft = (left: Item[]) => {
    const next = { ...pairs };
    Object.keys(next).filter((id) => !left.some((item) => item.id === id)).forEach((id) => delete next[id]);
    update({ options: { ...options, left }, answerKey: { pairs: next } });
  };

  return (
    <Stack gap="sm">
      <ItemListEditor
        label="Вопросы"
        items={options.left ?? []}
        marker="number"
        startNumber={startNumber}
        multiline
        addLabel="Добавить вопрос"
        placeholder="Например, Section A"
        create={() => ({ id: newId(), text: "" })}
        onChange={setLeft}
        extra={(item) => {
          const selectOptions = [
            { value: "", label: "–" },
            ...(options.right ?? []).map((choice, choiceIndex) => ({
              value: choice.id,
              label: matchingOptionChoiceLabel(choiceIndex, choice.text, labelStyle),
              disabled:
                !options.allowReuse
                && Object.entries(pairs).some(([otherLeft, rightId]) => otherLeft !== item.id && rightId === choice.id),
            })),
          ];
          return (
            <Select
              size="sm"
              label="Верный вариант"
              withAsterisk
              {...matchingAnswerSelectProps(selectOptions)}
              value={pairs[item.id] ?? ""}
              onChange={(next) => update({ answerKey: { pairs: { ...pairs, [item.id]: next } } })}
              options={selectOptions}
            />
          );
        }}
      />
    </Stack>
  );
}