import { ActionIcon, Alert, Badge, Button, Card, Group, Stack, TextInput, Tooltip } from "@mantine/core";
import { SettingsSectionTitle } from "@/shared/ui/SettingsSectionTitle";
import { useEffect, useRef, useState } from "react";
import type { ContentItem, Doc } from "@/entities/question/types";
import type { ExamDisplayType, PartExample, SectionPart, SectionType } from "@/entities/test/types";
import { emptyPartExample } from "@/features/question-types/content/partExample";
import { ContentFeedEditor } from "@/features/question-types/content/ContentFeedEditor";
import { scopeItems } from "@/features/question-types/content/contentItems";
import { sectionBlocksPartContentAudio } from "@/features/question-types/content/scopeContentAudio";
import { serializeInstructionDoc, toInstructionDoc } from "@/features/question-types/content/instructionDoc";
import { InstructionsField } from "@/features/question-types/widgets/InstructionsField";
import type { PartInput } from "@/features/tests/testsApi";
import { errorMessage } from "@/shared/api/client";
import { Icon } from "@/shared/ui/Icon";
import { Select } from "@/shared/ui/Select";
import { SettingsHint } from "@/shared/ui/SettingsHint";
import { MaterialLivePreview } from "./MaterialLivePreview";
import { PartExampleEditor } from "./PartExampleEditor";

type PartFormProps = {
  part: SectionPart;
  alone: boolean;
  examType?: ExamDisplayType;
  sectionType?: SectionType | null;
  sectionTitle?: string;
  sectionInstructions?: Doc;
  sectionItems?: ContentItem[];
  speakingAutoFlow?: boolean | null;
  defaultOneQuestionPerPage?: boolean;
  focused?: boolean;
  onActivate?: () => void;
  onSave: (input: PartInput) => Promise<void>;
  onDelete: () => void;
};

export function PartForm({
  part,
  alone,
  examType = "CUSTOM",
  sectionType = null,
  sectionTitle = "",
  sectionInstructions,
  sectionItems = [],
  speakingAutoFlow = null,
  defaultOneQuestionPerPage = true,
  focused = false,
  onActivate,
  onSave,
  onDelete,
}: PartFormProps) {
  const [title, setTitle] = useState(part.title);
  const [instructions, setInstructions] = useState<Doc>(() => toInstructionDoc(part.instructions));
  const [instructionAudioId, setInstructionAudioId] = useState<string | null>(() => part.instructionAudioId ?? null);
  const [items, setItems] = useState<ContentItem[]>(() => scopeItems(part));
  const sectionHasBedAudio = sectionBlocksPartContentAudio(sectionItems);
  const [oneQuestionPerPage, setOneQuestionPerPage] = useState<boolean | null>(() => part.oneQuestionPerPage ?? null);
  const [example, setExample] = useState<PartExample | null>(() => part.example ?? null);
  const [error, setError] = useState("");
  const showExample = examType === "TOEIC" || examType === "CUSTOM";
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    setTitle(part.title);
    setInstructions(toInstructionDoc(part.instructions));
    setInstructionAudioId(part.instructionAudioId ?? null);
    setItems(scopeItems(part));
    setOneQuestionPerPage(part.oneQuestionPerPage ?? null);
    setExample(part.example ?? null);
  }, [part.id, part.oneQuestionPerPage]);

  const persist = (patch: Partial<{
    title: string;
    instructions: Doc;
    instructionAudioId: string | null;
    items: ContentItem[];
    oneQuestionPerPage: boolean | null;
    example: PartExample | null;
  }>) => {
    const nextTitle = patch.title ?? title;
    const nextInstructions = patch.instructions ?? instructions;
    const nextInstructionAudio = patch.instructionAudioId !== undefined ? patch.instructionAudioId : instructionAudioId;
    const nextItems = patch.items ?? items;
    const nextOne = patch.oneQuestionPerPage !== undefined ? patch.oneQuestionPerPage : oneQuestionPerPage;
    const nextExample = patch.example !== undefined ? patch.example : example;
    const next: PartInput = {
      title: nextTitle,
      instructions: serializeInstructionDoc(nextInstructions),
      instructionAudioId: nextInstructionAudio,
      timeLimitMinutes: part.timeLimitMinutes ?? null,
      timeLimitSeconds: part.timeLimitSeconds ?? null,
      oneQuestionPerPage: nextOne,
      items: nextItems,
      ...(showExample ? { example: nextExample } : {}),
    };
    window.clearTimeout(timer.current);
    if (!next.title.trim()) {
      setError("Укажите название части");
      return;
    }
    timer.current = window.setTimeout(() => {
      onSave(next).then(() => setError(""), (failure: unknown) => setError(errorMessage(failure, "Не удалось сохранить часть")));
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
              Настройки части
            </Badge>
            <Tooltip label={alone ? "Убрать части" : "Удалить часть"}>
              <ActionIcon color="red" aria-label={alone ? "Убрать части" : "Удалить часть"} data-card-action onClick={onDelete}>
                <Icon name="trash" />
              </ActionIcon>
            </Tooltip>
          </Group>
          {error ? <Alert color="red" variant="light">{error}</Alert> : null}
          <Stack gap="md" component="section" aria-label="Основные">
            <SettingsSectionTitle>Основные</SettingsSectionTitle>
            <Group align="flex-end" gap="md" grow wrap="wrap">
              <TextInput
                label="Название части"
                withAsterisk
                value={title}
                maxLength={200}
                placeholder="Введите название"
                style={{ flex: "1 1 16rem", minWidth: "min(100%, 16rem)" }}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setTitle(value);
                  persist({ title: value });
                }}
              />
              <Select
                label="Показ вопросов в этой части"
                value={oneQuestionPerPage === null ? "inherit" : oneQuestionPerPage ? "one" : "all"}
                options={[
                  {
                    value: "inherit",
                    label: `Как во всём тесте (${defaultOneQuestionPerPage ? "по одному" : "все на одном экране"})`,
                  },
                  { value: "one", label: "По одному на экране" },
                  { value: "all", label: "Все на одном экране" },
                ]}
                style={{ flex: "1 1 16rem", minWidth: "min(100%, 16rem)" }}
                onChange={(value) => {
                  const next = value === "one" ? true : value === "all" ? false : null;
                  setOneQuestionPerPage(next);
                  persist({ oneQuestionPerPage: next });
                }}
              />
            </Group>
            <InstructionsField
              label="Инструкция"
              value={instructions}
              instructionAudioId={instructionAudioId}
              instructionAudioHint="Играет один раз на странице части, до заданий"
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
            title="Контент к части"
            titleSize="lg"
            items={items}
            allowedKinds={sectionHasBedAudio ? ["text", "video", "image"] : undefined}
            onChange={(next) => {
              setItems(next);
              persist({ items: next });
            }}
            addActions={
              showExample && !example ? (
                <Button variant="subtle" size="compact-sm" leftSection={<Icon name="plus" />} onClick={() => {
                  const next = emptyPartExample();
                  setExample(next);
                  persist({ example: next });
                }}
                >
                  Пример
                </Button>
              ) : null
            }
          />
          {sectionHasBedAudio ? (
            <SettingsHint>
              Аудио в контенте части недоступно, пока у секции уже есть аудио в контенте
            </SettingsHint>
          ) : (
            <SettingsHint>
              Фоновое аудио на всю часть. Если у секции уже есть своё аудио в контенте, фон части не включается
            </SettingsHint>
          )}
          {showExample && example ? (
            <PartExampleEditor
              example={example}
              onChange={(next) => {
                setExample(next);
                persist({ example: next });
              }}
              onRemove={() => {
                setExample(null);
                persist({ example: null });
              }}
            />
          ) : null}

        </Stack>
      </Card>
      <MaterialLivePreview
        ariaLabel="Превью части для участника"
        title={title}
        instructions={instructions}
        items={items}
        example={example}
        examType={examType}
        previewScope="part"
        sectionType={sectionType}
        sectionTitle={sectionTitle}
        sectionInstructions={sectionInstructions}
        sectionItems={sectionItems}
        speakingAutoFlow={speakingAutoFlow}
      />
    </Stack>
  );
}