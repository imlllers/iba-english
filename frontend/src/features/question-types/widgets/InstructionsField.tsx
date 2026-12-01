import { Button, Group, Paper, Stack, Text, UnstyledButton } from "@mantine/core";
import { useState } from "react";
import type { Doc } from "@/entities/question/types";
import { MediaPicker } from "@/features/media-library/MediaPicker";
import { useMedia } from "@/features/question-types/media/MediaContext";
import { SettingsHint } from "@/shared/ui/SettingsHint";
import { AppAudio } from "@/shared/ui/AppAudio";
import { Icon } from "@/shared/ui/Icon";
import { IconButton } from "@/shared/ui/IconButton";
import { toInstructionDoc } from "../content/instructionDoc";
import { RichTextEditor } from "../prompt/RichTextEditor";

type InstructionsFieldProps = {
  value: unknown;
  label?: string;
  description?: string;
  instructionAudioHint?: string;
  placeholder?: string;
  onChange: (doc: Doc) => void;
  toolbar?: "host" | "inline";
  blankTools?: boolean;
  instructionAudioId?: string | null;
  onInstructionAudioChange?: (mediaId: string | null) => void;
};

export function InstructionsField({
  value,
  label = "Инструкция",
  description,
  instructionAudioHint,
  onChange,
  toolbar = "host",
  blankTools = true,
  instructionAudioId = null,
  onInstructionAudioChange,
}: InstructionsFieldProps) {
  const media = useMedia();
  const [pickingAudio, setPickingAudio] = useState(false);
  const showInstructionAudio = Boolean(onInstructionAudioChange);

  return (
    <Stack gap="xs">
      <Stack gap={4}>
        <Text size="sm" fw={600}>{label}</Text>
        {description ? <SettingsHint>{description}</SettingsHint> : null}
      </Stack>
      <RichTextEditor
        label={label}
        mode="plain"
        value={toInstructionDoc(value)}
        onChange={onChange}
        toolbar={toolbar}
        blankTools={blankTools}
      />
      {showInstructionAudio ? (
        <Stack gap={4}>
          <Text size="sm" fw={600}>Аудио к инструкции</Text>
          {instructionAudioHint ? <SettingsHint>{instructionAudioHint}</SettingsHint> : null}
          {instructionAudioId ? (
            <Group gap="md" wrap="nowrap" align="center">
              <AppAudio src={media.asset(instructionAudioId)} maw={360} style={{ flex: 1, minWidth: 0 }} aria-label="Аудио инструкции" />
              <Button variant="subtle" size="compact-sm" onClick={() => setPickingAudio(true)}>Заменить</Button>
              <IconButton color="red" label="Убрать аудио" onClick={() => onInstructionAudioChange!(null)}>
                <Icon name="trash" />
              </IconButton>
            </Group>
          ) : (
            <UnstyledButton onClick={() => setPickingAudio(true)} style={{ width: "100%", borderRadius: "var(--mantine-radius-md)" }}>
              <Paper
                withBorder
                radius="md"
                px="md"
                py="lg"
                bg="gray.0"
                styles={{
                  root: {
                    borderStyle: "dashed",
                    minHeight: 72,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    "&:hover": { borderColor: "var(--mantine-color-iba-4)", background: "var(--mantine-color-iba-0)" },
                  },
                }}
              >
                <Group justify="center" gap="sm">
                  <Icon name="upload" />
                  <SettingsHint>Выберите аудиозапись</SettingsHint>
                </Group>
              </Paper>
            </UnstyledButton>
          )}
        </Stack>
      ) : null}
      {showInstructionAudio ? (
        <MediaPicker
          open={pickingAudio}
          kind="audio"
          onClose={() => setPickingAudio(false)}
          onPick={(asset) => {
            onInstructionAudioChange!(asset.id);
            setPickingAudio(false);
          }}
        />
      ) : null}
    </Stack>
  );
}