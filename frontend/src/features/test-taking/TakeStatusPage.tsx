import { Box, Card, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";
import { normalizeExamDisplayType } from "@/entities/test/settings";
import { runnerLayoutOf } from "./layouts/runnerLayout";
import { ToeflTakeShell } from "./layouts/toefl/ToeflTakeShell";
import { TOEFL_CARD_CONTENT_TOP_OFFSET } from "./layouts/toefl/toeflCardLayout";
import { TakeCenteredPage } from "./TakeCenteredPage";

export function TakeStatusPage({
  title,
  children,
  examType,
  examPreset,
}: {
  title: string;
  children?: ReactNode;
  examType?: string;
  examPreset?: string;
}) {
  const exam = normalizeExamDisplayType(examType, examPreset);
  const layout = runnerLayoutOf(exam);
  const ielts = layout === "ielts";
  const custom = layout === "custom";

  if (custom) {
    return (
      <TakeCenteredPage>
        <Card w="100%" maw={480} px="md" py="sm" bg="white" shadow="sm">
          <Stack gap="xl" w="100%" align="center" ta="center">
            <Text
              fw={700}
              ta="center"
              style={{ fontSize: "var(--type-h5-size)", lineHeight: "var(--type-h5-line)" }}
            >
              {title}
            </Text>
            {children ? (
              <Text size="md" c="dimmed" fw={500} ta="center">{children}</Text>
            ) : null}
          </Stack>
        </Card>
      </TakeCenteredPage>
    );
  }

  return (
    <ToeflTakeShell
      layout={layout}
      centerContent={!ielts}
      fillHeight
      fullWorkspace={ielts}
      ieltsTakeChrome={ielts ? "live" : undefined}
    >
      <Box
        data-take-intro
        w="100%"
        style={ielts ? undefined : { paddingTop: TOEFL_CARD_CONTENT_TOP_OFFSET }}
      >
        <Stack gap="xl" w="100%" align="center" ta="center">
          <Text
            fw={700}
            ta="center"
            style={{ fontSize: "var(--type-h5-size)", lineHeight: "var(--type-h5-line)" }}
          >
            {title}
          </Text>
          {children ? (
            <Box maw="var(--runner-toefl-centered-pane-max)" mx="auto" w="100%">
              <Text size="md" c="dimmed" fw={500} ta="center">{children}</Text>
            </Box>
          ) : null}
        </Stack>
      </Box>
    </ToeflTakeShell>
  );
}
