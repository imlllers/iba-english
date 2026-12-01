import { Box, Button, Stack, Text } from "@mantine/core";
import { useState, type ReactNode } from "react";
import { PreventExamCopy } from "../PreventExamCopy";
import { ToeflTakeShell, type RunnerStackedLayout } from "../layouts/toefl/ToeflTakeShell";
import { AudioVolumeCheck } from "./AudioVolumeCheck";
import { MicrophoneCheck } from "./MicrophoneCheck";

export type EquipmentCheckLayout = RunnerStackedLayout;
export type EquipmentCheckKind = "playback" | "microphone";

const TITLES: Record<EquipmentCheckKind, string> = {
  playback: "Sound Check",
  microphone: "Microphone Check",
};

type EquipmentCheckPanelProps = {
  kind: EquipmentCheckKind;
  continueLabel?: string;
  starting?: boolean;
  onContinue: () => void;
};

export function EquipmentCheckPanel({
  kind,
  continueLabel = "Continue",
  starting = false,
  onContinue,
}: EquipmentCheckPanelProps) {
  const [ready, setReady] = useState(false);
  const title = TITLES[kind];

  return (
    <Stack gap="xl" w="100%">
      <Text
        fw={700}
        ta="center"
        style={{ fontSize: "var(--type-h5-size)", lineHeight: "var(--type-h5-line)" }}
      >
        {title}
      </Text>
      <Box maw="var(--runner-toefl-centered-pane-max)" mx="auto" w="100%">
        <Stack gap="md">
          {kind === "playback" ? (
            <AudioVolumeCheck onReadyChange={setReady} />
          ) : (
            <MicrophoneCheck onReadyChange={setReady} />
          )}
          <Button fullWidth mt={4} disabled={!ready || starting} loading={starting} onClick={onContinue}>
            {starting ? "Preparing…" : continueLabel}
          </Button>
        </Stack>
      </Box>
    </Stack>
  );
}

type EquipmentCheckProps = {
  kind: EquipmentCheckKind;
  layout?: EquipmentCheckLayout;
  headerChildren?: ReactNode;
  continueLabel?: string;
  starting?: boolean;
  onContinue: () => void;
};

export function EquipmentCheck({
  kind,
  layout = "toefl",
  headerChildren,
  continueLabel,
  starting,
  onContinue,
}: EquipmentCheckProps) {
  return (
    <ToeflTakeShell
      layout={layout}
      centerContent
      fillHeight
      fullWorkspace={layout === "ielts"}
      ieltsTakeChrome={layout === "ielts" ? "live" : undefined}
      headerChildren={headerChildren}
    >
      <PreventExamCopy />
      <Box data-equipment-check data-take-intro w="100%">
        <EquipmentCheckPanel
          kind={kind}
          continueLabel={continueLabel}
          starting={starting}
          onContinue={onContinue}
        />
      </Box>
    </ToeflTakeShell>
  );
}