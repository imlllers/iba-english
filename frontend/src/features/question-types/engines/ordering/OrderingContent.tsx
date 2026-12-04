import { Stack, TextInput } from "@mantine/core";
import type { OrderingOptions } from "@/entities/question/types";
import { SettingsHint } from "@/shared/ui/SettingsHint";
import { ItemListEditor } from "../../widgets/ItemListEditor";
import { SegmentedChoice } from "../../widgets/SegmentedChoice";
import type { EditorProps } from "../types";
import { isOrderingWords, orderingPresentation, type OrderingPresentation } from "./orderingMode";

export function OrderingContent({ question, update }: EditorProps) {
  const options = question.options as OrderingOptions;
  const presentation = orderingPresentation(options);
  const words = isOrderingWords(options);
  const slots = presentation === "slots";

  const patch = (next: Partial<OrderingOptions>) => {
    const merged = { ...options, ...next };
    update({
      options: merged,
      answerKey: { order: (merged.items ?? []).map((item) => item.id) },
    });
  };

  return (
    <Stack gap="md">
      <SegmentedChoice
        label="Как отвечает участник"
        value={presentation}
        options={[
          { value: "list", label: "Перестановка" },
          { value: "slots", label: "Собрать из банка" },
        ]}
        onChange={(value) => patch({ presentation: value as OrderingPresentation })}
      />
      <SettingsHint>
        {slots
          ? "Перетаскивает элементы из банка в пропуски. Лишние и текст вокруг – по желанию"
          : "Меняет порядок элементов в списке. Ниже – правильный ответ"}
      </SettingsHint>

      <SegmentedChoice
        label="Что переставляем"
        value={words ? "words" : "parts"}
        options={[
          { value: "words", label: "Слова" },
          { value: "parts", label: "Части текста" },
        ]}
        onChange={(value) => patch({ joiner: value === "words" ? " " : "\n" })}
      />

      <ItemListEditor
        label={words ? "Правильный порядок слов" : "Правильный порядок частей"}
        items={options.items ?? []}
        min={0}
        marker="number"
        multiline={!words}
        addLabel={words ? "Добавить слово" : "Добавить часть"}
        onChange={(items) => patch({ items })}
      />

      {slots ? (
        <>
          <ItemListEditor
            label={words ? "Лишние слова в банке" : "Лишние части в банке"}
            items={options.distractors ?? []}
            min={0}
            marker="none"
            multiline={!words}
            addLabel={words ? "Добавить лишнее слово" : "Добавить лишнюю часть"}
            onChange={(distractors) => patch({ distractors })}
          />
          <TextInput
            label="Текст до пропусков"
            description="Необязательно. Например: The"
            value={options.prefix ?? ""}
            onChange={(event) => patch({ prefix: event.currentTarget.value })}
          />
          <TextInput
            label="Текст после пропусков"
            description="Необязательно. Например: fantastic"
            value={options.suffix ?? ""}
            onChange={(event) => patch({ suffix: event.currentTarget.value })}
          />
        </>
      ) : null}
    </Stack>
  );
}
