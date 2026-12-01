import { Box, Stack } from "@mantine/core";
import type { ContentItem, Doc } from "@/entities/question/types";
import type { ExamDisplayType } from "@/entities/test/types";
import type { ExamAudioBinding } from "@/features/question-types/content/ContentFeedView";
import { ContentFeedView } from "@/features/question-types/content/ContentFeedView";
import { contentItemFilled } from "@/features/question-types/content/contentItems";
import { passageFrameStyle, shouldFrameContentItems } from "@/features/question-types/content/passageFrame";
import { PromptView } from "@/features/question-types/prompt/PromptView";

type IeltsBlockPanelProps = {
  instructions?: Doc | null;
  items: ContentItem[];
  examType: ExamDisplayType;
  includeInstructions?: boolean;
  hideAudio?: boolean;
  examAudio?: ExamAudioBinding;
  playbackKey?: string;
};

export function IeltsBlockPanel({
  instructions,
  items,
  examType,
  includeInstructions = true,
  hideAudio = false,
  examAudio,
  playbackKey,
}: IeltsBlockPanelProps) {
  const feedItems = hideAudio
    ? items.filter((item) => !(item.kind === "audio" && item.mediaId))
    : items;
  const filled = feedItems.some(contentItemFilled);
  const hasInstructions = includeInstructions && instructions;
  if (!hasInstructions && !filled) {
    return null;
  }
  return (
    <Stack gap="sm" w="100%">
      {hasInstructions ? (
        <Box className="iba-test-copy" style={{ fontSize: "var(--type-body, 1rem)", fontWeight: 500 }}>
          <PromptView doc={instructions} />
        </Box>
      ) : null}
      {filled ? (
        <Box
          className="iba-test-copy"
          style={
            shouldFrameContentItems(feedItems, examType)
              ? passageFrameStyle
              : undefined
          }
        >
          <ContentFeedView
            items={feedItems}
            examAudio={examAudio}
            hideAudio={hideAudio}
            playbackKey={playbackKey}
          />
        </Box>
      ) : null}
    </Stack>
  );
}