import { ActionIcon, Alert, Badge, Card, Group, Stack, TextInput, Tooltip } from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import type { ContentItem, Doc } from "@/entities/question/types";
import type { ExamDisplayType, Section, SectionType } from "@/entities/test/types";
import { ContentFeedEditor } from "@/features/question-types/content/ContentFeedEditor";
import { scopeItems } from "@/features/question-types/content/contentItems";
import { anyPartHasContentBedAudio } from "@/features/question-types/content/scopeContentAudio";
import { serializeInstructionDoc, toInstructionDoc } from "@/features/question-types/content/instructionDoc";
import { InstructionsField } from "@/features/question-types/widgets/InstructionsField";
import { SCALE_SECTION_TYPES } from "@/features/score-scales/scoreScale";
import type { SectionInput } from "@/features/tests/testsApi";
import { errorMessage } from "@/shared/api/client";
import { Icon } from "@/shared/ui/Icon";
import { Select } from "@/shared/ui/Select";
import { Switch } from "@/shared/ui/Switch";
import { SettingsHint } from "@/shared/ui/SettingsHint";
import { SettingsSectionTitle } from "@/shared/ui/SettingsSectionTitle";
import { MaterialLivePreview } from "./MaterialLivePreview";

type SectionFormProps = {
  section: Section;
  sectionParts?: Section["parts"];
  total: number;
  examType?: ExamDisplayType;
  defaultAllowBackToQuestions?: boolean;
  defaultAllowBackToPart?: boolean;
  focused?: boolean;
  onActivate?: () => void;
  onSave: (input: SectionInput) => Promise<void>;
  onDelete: () => void;
};

function resolved(override: boolean | null | undefined, fallback: boolean) {
  return override ?? fallback;
}

export function SectionForm({
  section,
  sectionParts = [],
  total,
  examType = "CUSTOM",
  defaultAllowBackToQuestions = true,
  defaultAllowBackToPart = true,
  focused = false,
  onActivate,
  onSave,
  onDelete,
}: SectionFormProps) {
  const [title, setTitle] = useState(section.title);
  const [sectionType, setSectionType] = useState<SectionType>(section.sectionType);
  const [instructions, setInstructions] = useState<Doc>(() => toInstructionDoc(section.instructions));
  const [instructionAudioId, setInstructionAudioId] = useState<string | null>(() => section.instructionAudioId ?? null);
  const [items, setItems] = useState<ContentItem[]>(() => scopeItems(section));
  const partHasContentAudio = anyPartHasContentBedAudio(sectionParts);
  const [allowBackToQuestions, setAllowBackToQuestions] = useState(() =>
    resolved(section.allowBackToQuestions, defaultAllowBackToQuestions),
  );
  const [allowBackToPart, setAllowBackToPart] = useState(() =>
    resolved(section.allowBackToPart, defaultAllowBackToPart),
  );
  const [error, setError] = useState("");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    setTitle(section.title);
    setSectionType(section.sectionType);
    setInstructions(toInstructionDoc(section.instructions));
    setInstructionAudioId(section.instructionAudioId ?? null);
    setItems(scopeItems(section));
    setAllowBackToQuestions(resolved(section.allowBackToQuestions, defaultAllowBackToQuestions));
    setAllowBackToPart(resolved(section.allowBackToPart, defaultAllowBackToPart));
  }, [
    section.id,
    section.allowBackToQuestions,
    section.allowBackToPart,
    defaultAllowBackToQuestions,
    defaultAllowBackToPart,
  ]);

  const persist = (patch: Partial<{
    title: string;
    sectionType: SectionType;
    instructions: Doc;
    instructionAudioId: string | null;
    items: ContentItem[];
    allowBackToQuestions: boolean;
    allowBackToPart: boolean;
  }>) => {
    const nextTitle = patch.title ?? title;
    const nextInstructions = patch.instructions ?? instructions;
    const nextInstructionAudio = patch.instructionAudioId !== undefined ? patch.instructionAudioId : instructionAudioId;
    const nextItems = patch.items ?? items;
    const nextAllowQ = patch.allowBackToQuestions ?? allowBackToQuestions;
    const nextAllowP = patch.allowBackToPart ?? allowBackToPart;
    const next: SectionInput = {
      title: nextTitle,
      instructions: serializeInstructionDoc(nextInstructions),
      instructionAudioId: nextInstructionAudio,
      sectionType: patch.sectionType ?? sectionType,
      timeLimitMinutes: section.timeLimitMinutes,
      timeLimitSeconds: section.timeLimitSeconds ?? null,
      allowBackToQuestions: nextAllowQ,
      allowBackToPart: nextAllowP,
      items: nextItems,
    };
    window.clearTimeout(timer.current);
    if (!next.title.trim()) {
      setError("Укажите название секции");
      return;
    }
    timer.current = window.setTimeout(() => {
      onSave(next).then(() => setError(""), (failure: unknown) => setError(errorMessage(failure, "Не удалось сохранить секцию")));
    }, 600);
  };

  return (
    <Stack gap="sm">
      <Card
        radius="md"
        bg="white"
        onPointerDownCapture={(event) => {
          if (!(event.target as HTMLElement).closest("[data-card-action]")) onActivate?.();
        }}
        onFocusCapture={(event) => {
          if (!(event.target as HTMLElement).closest("[data-card-action]")) onActivate?.();
        }}
      >
        <Stack gap="md">
          <Group justify="space-between" gap="md" wrap="nowrap">
            <Badge variant={focused ? "filled" : "light"} color="iba" size="md">
              Настройки секции
            </Badge>
            <Tooltip label={total === 1 ? "В тесте должна остаться хотя бы одна секция" : "Удалить секцию"}>
              <ActionIcon
                color="red"
                aria-label="Удалить секцию"
                disabled={total === 1}
                data-card-action
                onClick={onDelete}
              >
                <Icon name="trash" />
              </ActionIcon>
            </Tooltip>
          </Group>
          {error ? <Alert color="red" variant="light">{error}</Alert> : null}
          <Stack gap="md" component="section" aria-label="Основные">
            <SettingsSectionTitle>Основные</SettingsSectionTitle>
            <Group gap="md" wrap="nowrap" align="flex-start" grow>
              <TextInput
                label="Название секции"
                withAsterisk
                value={title}
                maxLength={200}
                placeholder="Введите название"
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setTitle(value);
                  persist({ title: value });
                }}
              />
              {examType !== "CUSTOM" ? (
                <Select
                  label="Тип секции"
                  withAsterisk
                  value={sectionType === "CUSTOM" ? "" : sectionType}
                  options={SCALE_SECTION_TYPES}
                  onChange={(value) => {
                    if (!value) return;
                    const next = value as SectionType;
                    setSectionType(next);
                    persist({ sectionType: next });
                  }}
                />
              ) : null}
            </Group>
            {examType !== "CUSTOM" && sectionType === "CUSTOM" ? (
              <Alert color="yellow" variant="light">
                Выберите тип секции, иначе шкала баллов и оформление экзамена могут работать неправильно
              </Alert>
            ) : null}
            <Switch
              label="Можно возвращаться к заданиям в секции"
              labelSize="sm"
              checked={allowBackToQuestions}
              onChange={(checked) => {
                setAllowBackToQuestions(checked);
                persist({ allowBackToQuestions: checked });
              }}
            />
            <Switch
              label="Можно возвращаться к частям в секции"
              labelSize="sm"
              checked={allowBackToPart}
              onChange={(checked) => {
                setAllowBackToPart(checked);
                persist({ allowBackToPart: checked });
              }}
            />
            <InstructionsField
              label="Инструкция к секции"
              value={instructions}
              instructionAudioId={instructionAudioId}
              onInstructionAudioChange={(next) => {
                setInstructionAudioId(next);
                persist({ instructionAudioId: next });
              }}
              onChange={(doc) => {
                setInstructions(doc);
                persist({ instructions: doc });
              }}
            />
          </Stack>
          <ContentFeedEditor
            title="Контент к секции"
            titleSize="lg"
            items={items}
            allowedKinds={partHasContentAudio ? ["text", "video", "image"] : undefined}
            onChange={(next) => {
              setItems(next);
              persist({ items: next });
            }}
          />
          {partHasContentAudio ? (
            <SettingsHint>
              Аудио в контенте секции недоступно, пока у частей этой секции уже есть аудио в контенте
            </SettingsHint>
          ) : (
            <SettingsHint>
              Аудио в ленте – фон на всю секцию: старт при входе, доигрывает при переходах между страницами
            </SettingsHint>
          )}
        </Stack>
      </Card>
      <MaterialLivePreview
        ariaLabel="Превью секции для участника"
        title={title}
        instructions={instructions}
        items={items}
        examType={examType}
        previewScope="section"
        sectionType={sectionType}
      />
    </Stack>
  );
}
