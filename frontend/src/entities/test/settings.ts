import type {
  ErrorExplanationMode,
  ExamDisplayType,
  QuestionNumberFormat,
  QuestionNumberScope,
  TestSettings,
} from "./types";
import { normalizeResultDetail } from "./resultDisplay";

export const QUESTION_NUMBER_FORMATS: QuestionNumberFormat[] = [
  "none",
  "1",
  "1.",
  "1)",
  "(1)",
  "Q1",
  "Question 1",
];

export const QUESTION_NUMBER_FORMAT_LABELS: Record<QuestionNumberFormat, string> = {
  none: "Без нумерации",
  "1": "1",
  "1.": "1.",
  "1)": "1)",
  "(1)": "(1)",
  Q1: "Q1",
  "Question 1": "Question 1",
};

export const QUESTION_NUMBER_SCOPES: QuestionNumberScope[] = ["test", "section", "part"];

export const EXAM_DISPLAY_TYPES: ExamDisplayType[] = ["CUSTOM", "IELTS", "TOEFL", "TOEIC"];

export const ERROR_EXPLANATION_MODES: ErrorExplanationMode[] = ["off", "during", "after", "both"];

export function normalizeErrorExplanationMode(raw: unknown): ErrorExplanationMode {
  return ERROR_EXPLANATION_MODES.includes(raw as ErrorExplanationMode)
    ? (raw as ErrorExplanationMode)
    : "off";
}

export function normalizeQuestionNumberFormat(raw: unknown): QuestionNumberFormat {
  return QUESTION_NUMBER_FORMATS.includes(raw as QuestionNumberFormat)
    ? (raw as QuestionNumberFormat)
    : "1";
}

export function defaultQuestionNumberFormat(
  raw: unknown,
  examType: ExamDisplayType,
): QuestionNumberFormat {
  if (raw !== undefined && raw !== null && String(raw).trim() !== "") {
    return normalizeQuestionNumberFormat(raw);
  }
  return examType === "TOEFL" ? "none" : "1";
}

export function normalizeQuestionNumberScope(raw: unknown): QuestionNumberScope {
  return QUESTION_NUMBER_SCOPES.includes(raw as QuestionNumberScope)
    ? (raw as QuestionNumberScope)
    : "test";
}

function defaultQuestionNumberScope(
  raw: unknown,
  examType: ExamDisplayType,
  examPreset?: string | null,
  scoreScale?: TestSettings["scoreScale"],
): QuestionNumberScope {
  if (raw !== undefined && raw !== null && String(raw).trim() !== "") {
    return normalizeQuestionNumberScope(raw);
  }
  if (examType === "TOEFL") {
    return "part";
  }
  const toeicSw = examPreset === "TOEIC_SW"
    || scoreScale?.sourceId === "toeic_sw"
    || scoreScale?.scale?.id === "toeic_sw";
  return toeicSw ? "section" : "test";
}

export const RESULT_DISPLAY_ENABLED = false;

export const RESULT_REVIEW_ENABLED = false;

export const ERROR_EXPLANATIONS_ENABLED = false;

const OFFICIAL_EXAM_TYPES: ReadonlySet<ExamDisplayType> = new Set(["IELTS", "TOEFL", "TOEIC"]);

export function isOfficialExamType(examType: ExamDisplayType | null | undefined): boolean {
  return OFFICIAL_EXAM_TYPES.has(examType ?? "CUSTOM");
}

export function resultDisplayEnabled(examType?: ExamDisplayType | null): boolean {
  const type = examType ?? "CUSTOM";
  return RESULT_DISPLAY_ENABLED || isOfficialExamType(type) || type === "CUSTOM";
}

export function resultReviewEnabled(examType?: ExamDisplayType | null): boolean {
  return RESULT_REVIEW_ENABLED || isOfficialExamType(examType);
}

export function errorExplanationsEnabled(examType?: ExamDisplayType | null): boolean {
  return ERROR_EXPLANATIONS_ENABLED || (examType ?? "CUSTOM") === "CUSTOM";
}

export const DISABLED_EXAM_TYPES: ReadonlySet<ExamDisplayType> = new Set<ExamDisplayType>(["CUSTOM"]);
export const isExamTypeDisabled = (type: string | null | undefined) => DISABLED_EXAM_TYPES.has(type as ExamDisplayType);
export const DISABLED_SUFFIX = " – временно недоступен";

export const EXAM_TYPE_OPTIONS: { value: ExamDisplayType; label: string; disabled?: boolean }[] = (
  [
    { value: "CUSTOM", label: "Пользовательский" },
    { value: "IELTS", label: "IELTS" },
    { value: "TOEFL", label: "TOEFL" },
    { value: "TOEIC", label: "TOEIC" },
  ] as { value: ExamDisplayType; label: string }[]
).map((option) => (isExamTypeDisabled(option.value)
  ? { ...option, label: option.label + DISABLED_SUFFIX, disabled: true }
  : option));

export function defaultOneQuestionPerPage(raw: unknown, examType: ExamDisplayType): boolean {
  if (raw !== undefined && raw !== null) {
    return raw !== false;
  }
  return examType !== "CUSTOM";
}

export function normalizeExamDisplayType(raw: unknown, examPreset?: string | null): ExamDisplayType {
  if (EXAM_DISPLAY_TYPES.includes(raw as ExamDisplayType)) {
    return raw as ExamDisplayType;
  }
  if (raw === "" || raw == null) {
    if (examPreset === "IELTS" || examPreset === "TOEFL" || examPreset === "TOEIC") {
      return examPreset;
    }
    if (typeof examPreset === "string" && examPreset.startsWith("TOEIC")) {
      return "TOEIC";
    }
  }
  return "CUSTOM";
}

function normalizeVideoAutoStart(source: Partial<TestSettings>): boolean {
  if (source.videoAutoStart !== undefined) {
    return Boolean(source.videoAutoStart);
  }
  return Boolean(source.audioAutoStart);
}

export function normalizeTestSettings(
  raw: Partial<TestSettings> | null | undefined,
  examPreset?: string | null,
): TestSettings {
  const source = raw ?? {};
  const resultDetail = normalizeResultDetail(source.resultDetail);
  const focus = source.focusLossMaxWarnings;
  const attempts = source.maxAttempts;
  const examType = normalizeExamDisplayType(source.examType, examPreset);
  const questionNumberScope = defaultQuestionNumberScope(
    source.questionNumberScope,
    examType,
    examPreset,
    source.scoreScale,
  );
  return {
    requireParticipantName: true,
    requireParticipantEmail: source.requireParticipantEmail !== false,
    allowBackToQuestions: source.allowBackToQuestions !== false,
    allowBackToPart: source.allowBackToPart !== false,
    allowBackToSection: source.allowBackToSection !== false,
    focusLossMaxWarnings: typeof focus === "number" && focus > 0 ? focus : null,
    audioAutoStart: Boolean(source.audioAutoStart),
    videoAutoStart: normalizeVideoAutoStart(source),
    questionNumberFormat: defaultQuestionNumberFormat(source.questionNumberFormat, examType),
    questionNumberScope,
    examType,
    oneQuestionPerPage: defaultOneQuestionPerPage(source.oneQuestionPerPage, examType),
    errorExplanationMode: normalizeErrorExplanationMode(source.errorExplanationMode),
    showResultToParticipant: source.showResultToParticipant !== false,
    resultDetail,
    maxAttempts: typeof attempts === "number" && attempts > 0 ? attempts : null,
    timeLimitMinutes: typeof source.timeLimitMinutes === "number" && source.timeLimitMinutes > 0
      ? source.timeLimitMinutes
      : null,
    timeLimitSectionTypes: source.timeLimitSectionTypes ?? null,
    allowEarlySubmit: source.allowEarlySubmit !== false,
    autoAdvanceOnQuestionTimeout: Boolean(source.autoAdvanceOnQuestionTimeout),
    autoAdvanceOnPartTimeout: Boolean(source.autoAdvanceOnPartTimeout),
    pausePartTimerDuringAudio: Boolean(source.pausePartTimerDuringAudio),
    availableFrom: source.availableFrom ?? null,
    availableUntil: source.availableUntil ?? null,
    emailResultToParticipant: Boolean(source.emailResultToParticipant),
    scoreScale: source.scoreScale && typeof source.scoreScale === "object" && source.scoreScale.scale ? source.scoreScale : null,
  };
}

export function withNormalizedSettings<T extends { settings?: Partial<TestSettings> | null; examPreset?: string | null }>(
  test: T,
): T & { settings: TestSettings } {
  return { ...test, settings: normalizeTestSettings(test.settings, test.examPreset) };
}
