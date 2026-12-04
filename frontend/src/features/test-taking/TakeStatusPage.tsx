import { Box, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";
import { normalizeExamDisplayType } from "@/entities/test/settings";
import { runnerLayoutOf } from "./layouts/runnerLayout";
import { ToeflTakeShell } from "./layouts/toefl/ToeflTakeShell";
import { TOEFL_CARD_CONTENT_TOP_OFFSET } from "./layouts/toefl/toeflCardLayout";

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
  const layout = exam === "IELTS" || exam === "TOEFL" || exam === "TOEIC"
    ? runnerLayoutOf(exam)
    : "toefl";
  const ielts = layout === "ielts";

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
