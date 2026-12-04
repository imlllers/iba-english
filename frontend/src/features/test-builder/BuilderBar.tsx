import { Box, Button, Group, Stack, Text } from "@mantine/core";
import type { ExamTest } from "@/entities/test/types";
import { FormatToolbarHost } from "@/features/question-types/prompt/RichTextEditor";
import { Icon } from "@/shared/ui/Icon";
import { IconButton } from "@/shared/ui/IconButton";
import { SaveIndicator, type SaveState } from "@/shared/ui/SaveIndicator";

export type BuilderWorkspace = "builder" | "settings";

type BuilderBarProps = {
  test: ExamTest;
  workspace: BuilderWorkspace;
  publishing: boolean;
  onPreview: () => void;
  onPublish: () => void;
  autosaveState?: SaveState;
  showFormatToolbar?: boolean;
};

export function BuilderBar({
  test,
  workspace,
  publishing,
  onPreview,
  onPublish,
  autosaveState,
  showFormatToolbar = workspace === "builder",
}: BuilderBarProps) {
  const updateMode = test.status === "PUBLISHED" && Boolean(test.hasUnpublishedChanges);

  const publication = updateMode ? (
    <Text size="sm" c="dimmed" fw={500} style={{ whiteSpace: "nowrap" }}>
      Есть изменения
    </Text>
  ) : null;

  return (
    <Box h="100%" pos="relative">
      {showFormatToolbar ? (
        <Box
          className="builder-format-toolbar-slot iba-grid-cols-5-10"
          pos="absolute"
          top={0}
          bottom={0}
          style={{
            left: "calc(var(--grid-col-start-5) - var(--app-shell-navbar-width, var(--sidebar-width)))",
            width: "var(--grid-cols-5-10-width)",
            maxWidth: "100%",
            display: "flex",
            alignItems: "center",
            pointerEvents: "none",
            zIndex: 1,
          }}
        >
          <Box data-format-toolbar style={{ pointerEvents: "auto", width: "100%", position: "relative", zIndex: 5 }}>
            <FormatToolbarHost hideWhenInactive={workspace === "settings"} />
          </Box>
        </Box>
      ) : null}

      <Group
        justify="flex-end"
        wrap="nowrap"
        gap="md"
        px="md"
        h="100%"
        style={{ position: "relative", zIndex: 2, pointerEvents: "none" }}
      >
        <Group gap="md" wrap="nowrap" style={{ flex: "none", pointerEvents: "auto" }}>
          <IconButton size="lg" label="Демо-версия" onClick={onPreview}>
            <Icon name="eye" size={20} />
          </IconButton>
          <Button loading={publishing} onClick={onPublish}>
            {publishing
              ? updateMode ? "Обновление…" : "Сохранение…"
              : updateMode ? "Обновить" : "Сохранить"}
          </Button>
        </Group>
      </Group>

      {(publication || autosaveState) && (
        <Box
          pos="absolute"
          top="100%"
          right="var(--mantine-spacing-md)"
          mt={6}
          style={{ zIndex: 50, pointerEvents: "none" }}
        >
          <Stack gap={0} align="flex-end">
            {publication}
            {autosaveState ? <SaveIndicator state={autosaveState} /> : null}
          </Stack>
        </Box>
      )}
    </Box>
  );
}
