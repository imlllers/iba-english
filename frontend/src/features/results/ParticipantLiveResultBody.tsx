import { useMemo } from "react";
import { Stack, Text, Title } from "@mantine/core";
import type { ParticipantExplanationItem, ParticipantResult, ScaleResult } from "@/entities/attempt/types";
import type { ExamDisplayType, ResultDetail } from "@/entities/test/types";
import {
  normalizeResultDetail,
  resultShowsOverall,
  resultShowsScaleSections,
} from "@/entities/test/resultDisplay";
import { usesStackedTakeChrome } from "@/features/test-taking/layouts/runnerLayout";
import { ParticipantOverallScore, ParticipantScoreDisplay } from "@/features/results/ParticipantScoreDisplay";

type ParticipantLiveResultBodyProps = {
  examType: ExamDisplayType;
  resultDetail: ResultDetail;
  showResultToParticipant: boolean;
  emailResultToParticipant: boolean;
  participantEmail?: string | null;
  hasSpeakingSection: boolean;
  scoreVisible: boolean;
  score?: number | null;
  maxScore?: number | null;
  scale?: ParticipantResult["scale"];
  explanations?: ParticipantExplanationItem[];
  previewNote?: string;
};

function liveOverallNumbers(
  scale: ParticipantResult["scale"] | undefined,
  score: number | null | undefined,
  maxScore: number | null | undefined,
): { value: number; max: number | null; level: string | null; scaleTitle?: string } | null {
  if (scale?.total != null) {
    const gaugeMax = scale.totalMax ?? scale.sections[0]?.max ?? null;
    return {
      value: scale.total,
      max: gaugeMax,
      level: scale.level,
      scaleTitle: scale.title,
    };
  }
  if (score == null) {
    return null;
  }
  return {
    value: score,
    max: maxScore ?? null,
    level: scale?.level ?? null,
    scaleTitle: scale?.title,
  };
}

function ieltsParticipantScale(
  scale: ScaleResult | undefined,
  ieltsSpeakingSeparate: boolean,
): ScaleResult | undefined {
  if (!scale || !ieltsSpeakingSeparate) {
    return scale;
  }
  return {
    ...scale,
    sections: scale.sections.filter((section) => section.name !== "Speaking"),
    total: null,
    level: null,
  };
}

export function ParticipantLiveResultBody({
  examType,
  resultDetail,
  showResultToParticipant,
  emailResultToParticipant,
  participantEmail,
  hasSpeakingSection,
  scoreVisible,
  score,
  maxScore,
  scale,
  explanations,
  previewNote,
}: ParticipantLiveResultBodyProps) {
  const detail = normalizeResultDetail(resultDetail);
  const wrongExplanations = (explanations ?? []).filter(
    (item) => item.correct === false && Boolean(item.explanation?.trim()),
  );
  const ieltsSpeakingSeparate = examType === "IELTS" && !hasSpeakingSection;
  const displayScale = useMemo(
    () => ieltsParticipantScale(scale, ieltsSpeakingSeparate),
    [scale, ieltsSpeakingSeparate],
  );
  const showOverallTop =
    showResultToParticipant
    && scoreVisible
    && resultShowsOverall(detail)
    && !ieltsSpeakingSeparate;
  const overall = showOverallTop ? liveOverallNumbers(displayScale, score, maxScore) : null;
  const showScaleBreakdown =
    showResultToParticipant
    && scoreVisible
    && Boolean(displayScale)
    && (resultShowsScaleSections(detail) || ieltsSpeakingSeparate);
  const hideBreakdownOverall =
    ieltsSpeakingSeparate
    || detail === "sections_only"
    || (detail === "score_and_scale" && showOverallTop);

  return (
    <Stack gap="md" align="center" ta="center" w="100%">
      {previewNote ? (
        <Text size="sm" c="dimmed" maw={480}>
          {previewNote}
        </Text>
      ) : null}
      <Stack gap="sm" align="center" w="100%">
        {usesStackedTakeChrome(examType) ? (
          <Text
            fw={700}
            style={{ fontSize: "var(--type-h5-size)", lineHeight: "var(--type-h5-line)" }}
          >
            Test completed
          </Text>
        ) : (
          <Title order={1}>Test completed</Title>
        )}
        <Text size="md" ta="center">
          Your answers have been submitted. You can close this page
        </Text>
      </Stack>

      {overall ? (
        <ParticipantOverallScore
          value={overall.value}
          max={overall.max}
          level={overall.level}
          scaleTitle={overall.scaleTitle}
        />
      ) : null}

      {showScaleBreakdown && displayScale ? (
        <ParticipantScoreDisplay
          scale={displayScale}
          examType={examType}
          rawScore={score}
          rawMaxScore={maxScore}
          hideOverall={hideBreakdownOverall}
        />
      ) : null}

      {wrongExplanations.length > 0 ? (
        <Stack gap="sm" align="stretch" w="100%" maw={560}>
          <Text fw={700} ta="left">Incorrect answers</Text>
          {wrongExplanations.map((item) => {
            const label = item.count > 1
              ? `Question ${item.number}-${item.number + item.count - 1}`
              : `Question ${item.number}`;
            return (
              <Stack key={item.questionId} gap={4} align="stretch" ta="left">
                <Text size="sm" fw={600}>{label}</Text>
                <Text size="sm" c="dimmed" style={{ whiteSpace: "pre-wrap" }}>{item.explanation}</Text>
              </Stack>
            );
          })}
        </Stack>
      ) : null}

      {emailResultToParticipant ? (
        <Text size="md" maw={480}>
          Your result will be sent to{" "}
          {participantEmail?.trim() ? (
            <Text span fw={600}>{participantEmail.trim()}</Text>
          ) : (
            <Text span fw={600}>the email address you provided when starting the test</Text>
          )}
          .
        </Text>
      ) : null}
    </Stack>
  );
}