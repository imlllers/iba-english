import { Stack, TextInput } from "@mantine/core";
import type { Item, MatchingOptions } from "@/entities/question/types";
import { matchingOptionLabelStyle, optionLabel, type OptionLabelStyle } from "@/shared/lib/format";
import { Select } from "@/shared/ui/Select";
import { Switch } from "@/shared/ui/Switch";
import { ItemListEditor } from "../../widgets/ItemListEditor";
import type { EditorProps } from "../types";
const LABEL_STYLE_OPTIONS: Array<{ value: OptionLabelStyle; label: string }> = [
  { value: "none", label: "Без обозначения" },
  { value: "roman", label: "Римские (i, ii, iii…)" },
  { value: "upper", label: "Заглавные (A, B, C…)" },
  { value: "lower", label: "Строчные (a, b, c…)" },
  { value: "arabic", label: "Цифры (1, 2, 3…)" },
];

export function MatchingContent({ question, update }: EditorProps) {
  const options = question.options as MatchingOptions;
  const pairs = (question.answerKey.pairs as Record<string, string>) ?? {};
  const labelStyle = matchingOptionLabelStyle(options.optionLabelStyle);
  const set = (patch: Partial<MatchingOptions>) => update({ options: { ...options, ...patch } });
  const showMarkers = labelStyle !== "none";
  const formatMarker = showMarkers ? (index: number) => optionLabel(index, labelStyle) : undefined;

  const setRight = (right: Item[]) => {
    const ids = new Set(right.map((item) => item.id));
    const next = { ...pairs };
    for (const [leftId, rightId] of Object.entries(next)) {
      if (rightId && !ids.has(rightId)) delete next[leftId];
    }
    update({ options: { ...options, right }, answerKey: { pairs: next } });
  };

  return (
    <Stack gap="md">
      <Switch
        checked={Boolean(options.allowReuse)}
        onChange={(allowReuse) => set({ allowReuse })}
        label="Один вариант можно выбрать для нескольких элементов"
      />
      <Select
        label="Обозначения вариантов"
        value={labelStyle}
        onChange={(next) => set({ optionLabelStyle: (next as OptionLabelStyle) || "upper" })}
        options={LABEL_STYLE_OPTIONS}
      />
      <TextInput
        label="Заголовок списка вариантов"
        placeholder="Например, List of Headings"
        value={options.rightTitle ?? ""}
        onChange={(event) => set({ rightTitle: event.currentTarget.value })}
      />
      <ItemListEditor
        label="Варианты"
        items={options.right ?? []}
        marker="none"
        formatMarker={formatMarker}
        multiline
        addLabel="Добавить вариант"
        placeholder="Текст варианта"
        onChange={setRight}
      />
    </Stack>
  );
}