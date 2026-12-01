import { Box, Stack, Text } from "@mantine/core";
import type { Doc } from "@/entities/question/types";
import { PromptView } from "@/features/question-types/prompt/PromptView";

type IeltsScopeHeadingProps = {
  sectionTitle: string;
  partTitle?: string | null;
  sectionInstructions?: Doc | null;
  partInstructions?: Doc | null;
  showPartInstructions?: boolean;
  hideScopeTitles?: boolean;
};

export function IeltsScopeHeading({
  sectionTitle,
  partTitle,
  sectionInstructions,
  partInstructions,
  showPartInstructions = true,
  hideScopeTitles = false,
}: IeltsScopeHeadingProps) {
  const showTitles = !hideScopeTitles && (sectionTitle.trim() || partTitle?.trim());
  const showSectionInstr = Boolean(sectionInstructions);
  const showPartInstr = showPartInstructions && Boolean(partInstructions);
  if (!showTitles && !showSectionInstr && !showPartInstr) {
    return null;
  }
  return (
    <Stack gap={6}>
      {showTitles ? (
        <Stack gap={2} mb={showSectionInstr || showPartInstr ? 12 : 0}>
          {sectionTitle.trim() ? (
            <Text
              fw={700}
              lh={1.2}
              style={{ fontSize: "var(--type-h5-size)" }}
            >
              {sectionTitle}
            </Text>
          ) : null}
          {partTitle?.trim() ? (
            <Text
              fw={600}
              c="dimmed"
              lh={1.2}
              style={{ fontSize: "var(--type-h6-size)" }}
            >
              {partTitle}
            </Text>
          ) : null}
        </Stack>
      ) : null}
      {sectionInstructions ? (
        <Box className="iba-test-copy" style={{ fontSize: "var(--type-body, 1rem)", fontWeight: 500 }}>
          <PromptView doc={sectionInstructions} />
        </Box>
      ) : null}
      {showPartInstructions && partInstructions ? (
        <Box className="iba-test-copy" style={{ fontSize: "var(--type-body, 1rem)", fontWeight: 500 }}>
          <PromptView doc={partInstructions} />
        </Box>
      ) : null}
    </Stack>
  );
}