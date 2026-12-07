import { Box, Stack, Text } from "@mantine/core";
import type { MatchingOptions } from "@/entities/question/types";
import { matchingOptionChoiceLabel, matchingOptionLabelStyle, optionLabel } from "@/shared/lib/format";
import { Select } from "@/shared/ui/Select";
import { passageFrameStyle } from "../../content/passageFrame";
import { matchingAnswerSelectProps } from "./matchingLayout";
import { formatQuestionNumber } from "../../numbering";
import type { PlayerProps } from "../types";

const rowStyle = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  columnGap: "0.5rem",
  rowGap: "0.25rem",
  paddingBlock: 4,
  fontSize: "var(--type-body, 1rem)",
} as const;

const bankItemStyle = {
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  gap: "var(--mantine-spacing-xs)",
  alignItems: "baseline",
  fontSize: "inherit",
} as const;

const sectionTitleStyle = {
  fontSize: "var(--type-body, 1rem)",
  lineHeight: "inherit",
  width: "100%",
} as const;

const bankListVerticalStyle = {
  listStyle: "none",
  margin: 0,
  padding: 0,
} as const;

const bankUnlabeledOptionsStyle = {
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "space-evenly",
  alignItems: "baseline",
  columnGap: "calc(var(--grid-gutter) * 2)",
  rowGap: "var(--mantine-spacing-md)",
  width: "100%",
  minWidth: 0,
  margin: 0,
  fontSize: "inherit",
  lineHeight: "inherit",
  boxSizing: "border-box",
} as const;

export function MatchingPlayer({
  question,
  answer,
  onAnswer,
  readOnly,
  startNumber = 1,
  numberFormat = "1",
  examType,
  hideLeftTitle = false,
  showBank = true,
  showStatements = true,
}: PlayerProps) {
  const options = question.options as MatchingOptions;
  const pairs = (answer.pairs as Record<string, string>) ?? {};
  const right = options.right ?? [];
  const left = options.left ?? [];
  const taken = new Set(Object.values(pairs));
  const leftTitle = options.leftTitle?.trim() ?? "";
  const rightTitle = options.rightTitle?.trim() ?? "";
  const labelStyle = matchingOptionLabelStyle(options.optionLabelStyle);
  const showOptionMarkers = labelStyle !== "none";
  const formatMarker = (index: number) => optionLabel(index, labelStyle);
  const bank = (
    <Box className="question-matching-bank-panel iba-passage-frame" style={passageFrameStyle}>
      <Stack gap="xs" align={showOptionMarkers ? undefined : "stretch"} style={showOptionMarkers ? undefined : { width: "100%" }}>
        {rightTitle ? (
          <Text fw={700} ta="center" style={sectionTitleStyle}>
            {rightTitle}
          </Text>
        ) : null}
        {showOptionMarkers ? (
          <Stack gap={6} component="ul" style={bankListVerticalStyle}>
            {right.map((choice, index) => (
              <Box key={choice.id} component="li" style={bankItemStyle}>
                <Text fw={700}>{formatMarker(index)}</Text>
                <Text fw={500}>{choice.text}</Text>
              </Box>
            ))}
          </Stack>
        ) : (
          <Box component="p" style={bankUnlabeledOptionsStyle}>
            {right.map((choice) => (
              <Text key={choice.id} component="span" fw={500} style={{ fontSize: "inherit", lineHeight: "inherit", textAlign: "center" }}>
                {choice.text}
              </Text>
            ))}
          </Box>
        )}
      </Stack>
    </Box>
  );

  const statements = (
    <Stack gap="xs" className="iba-matching-statements">
      {!hideLeftTitle && leftTitle ? (
        <Text fw={700} ta="center" style={sectionTitleStyle}>
          {leftTitle}
        </Text>
      ) : null}
      <Box component="ol" start={startNumber} style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {left.map((item, index) => {
          const number = startNumber + index;
          const selectOptions = [
            { value: "", label: "–" },
            ...right.map((choice, choiceIndex) => ({
              value: choice.id,
              label: showOptionMarkers
                ? formatMarker(choiceIndex)
                : matchingOptionChoiceLabel(choiceIndex, choice.text, labelStyle),
              disabled: !options.allowReuse && taken.has(choice.id) && pairs[item.id] !== choice.id,
            })),
          ];
          const selectLayout = matchingAnswerSelectProps(selectOptions);
          const questionLabel = examType === "CUSTOM" ? "" : formatQuestionNumber(number, numberFormat);
          return (
            <Box key={item.id} component="li" style={rowStyle}>
              {questionLabel ? (
                <Text fw={700} style={{ flex: "none", fontSize: "inherit", lineHeight: "inherit" }}>
                  {questionLabel}
                </Text>
              ) : null}
              <Text
                className="iba-matching-question-text"
                fw={500}
                style={{ flex: "1 1 8rem", minWidth: 0, fontSize: "inherit", lineHeight: "inherit" }}
              >
                {item.text}
              </Text>
              <Box style={{ flex: "none" }}>
                <Select
                  size="sm"
                  ariaLabel={questionLabel ? `Answer for ${number}` : `Answer for ${item.text || number}`}
                  {...selectLayout}
                  value={pairs[item.id] ?? ""}
                  disabled={readOnly}
                  onChange={(next) => onAnswer({ pairs: { ...pairs, [item.id]: next } })}
                  options={selectOptions}
                />
              </Box>
            </Box>
          );
        })}
      </Box>
    </Stack>
  );

  if (!showBank && !showStatements) {
    return null;
  }

  return (
    <Stack gap={showBank && showStatements ? "var(--grid-gutter)" : undefined} style={{ width: "100%" }}>
      {showBank ? bank : null}
      {showStatements ? statements : null}
    </Stack>
  );
}