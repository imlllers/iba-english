import { Alert, Box, Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AnswerData, ContentItem, Doc } from "@/entities/question/types";
import { errorExplanationsEnabled, normalizeQuestionNumberFormat } from "@/entities/test/settings";
import {
  formatQuestionRange,
  isSlotAnswered,
  questionNumbersVisible,
  questionSlotCount,
} from "@/features/question-types/numbering";
import { blockItems, contentItemFilled, scopeItems } from "@/features/question-types/content/contentItems";
import { instructionHasContent, toInstructionDoc } from "@/features/question-types/content/instructionDoc";
import { PartExampleView } from "@/features/question-types/content/PartExampleView";
import { partExampleFilled } from "@/features/question-types/content/partExample";
import { ContentFeedView, type ExamAudioBinding } from "@/features/question-types/content/ContentFeedView";
import { PromptView } from "@/features/question-types/prompt/PromptView";
import { LimitedAudio } from "@/features/question-types/media/LimitedAudio";
import { useMedia } from "@/features/question-types/media/MediaContext";
import { QuestionPlayer } from "@/features/question-types/QuestionPlayer";
import { engineOf } from "@/features/question-types/registry";
import { useNow } from "@/shared/lib/useNow";
import { limitSecondsFromSection } from "@/shared/lib/durationMmSs";
import { partLimitSeconds } from "../../partTiming";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { needsForwardConfirm } from "../../runnerNavigation";
import { ScopeLeaveDialog } from "../../ScopeLeaveDialog";
import { SettingsHint } from "@/shared/ui/SettingsHint";
import { Countdown } from "../../Countdown";
import { activeGateKey, audioDrivenTimedPage, pageGateAudios, questionAudioReady, speakingPromptCanStart } from "../../pageAudioGate";
import { pageInteractionReady } from "../../partTimerGate";
import { isSpeakingAutoFlow, speakingPageRecorded } from "../../speakingAutoFlow";
import { questionReadingSeconds } from "../../readingPhase";
import { buildRunnerPages } from "../../runnerPages";
import { publicApi } from "../../publicApi";
import { shouldAutoPlayQuestionTaskVideo } from "../toefl/questionTaskVideo";
import { IeltsScopeHeading } from "../ielts/IeltsScopeHeading";
import { ToeflTakeShell } from "../toefl/ToeflTakeShell";
import { RunnerDemoQuestionNav } from "../../RunnerDemoQuestionNav";
import { useFocusLossGuard } from "../../useFocusLossGuard";
import { usePersistentPageIndex } from "../../usePersistentPageIndex";
import { runnerChromeNavButtonSize, showRunnerBack, showRunnerForward } from "../../runnerChromeNav";
import type { RunnerPage } from "../../runnerPages";
import type { TestRunnerProps } from "../../runnerTypes";
import { gateKeysSharingMedia, nextScopeBedTrack, resolveActiveScopeBed } from "../../scopeBedPlayer";
import "./customRunner.css";

const EXAM_TYPE = "CUSTOM" as const;

function CustomMaterialCard({
  instructions,
  items,
  examAudio,
  playbackKey,
}: {
  instructions?: Doc | null;
  items: ContentItem[];
  examAudio?: ExamAudioBinding;
  playbackKey?: string;
}) {
  const filled = items.some(contentItemFilled);
  const hasInstructions = Boolean(instructions && instructionHasContent(instructions));
  if (!hasInstructions && !filled) {
    return null;
  }
  return (
    <Box className="custom-runner-material-card iba-test-copy">
      <Stack gap="sm" w="100%">
        {hasInstructions && instructions ? <PromptView doc={instructions} /> : null}
        {filled ? (
          <ContentFeedView items={items} examAudio={examAudio} playbackKey={playbackKey} />
        ) : null}
      </Stack>
    </Box>
  );
}

function leftSeconds(end: string | null | undefined, now: number) {
  return end ? Math.ceil((new Date(end).getTime() - now) / 1000) : null;
}

export function CustomRunner(props: TestRunnerProps) {
  const {
    test, answers, onAnswer, saveError, expiresAt, blockEndsAt = null, sectionEnds,
    partEnds = {}, questionEnds = {},
    onEnterSection, onEnterPart, onEnterQuestions,
    onSubmit, onExpire, onFocusLossExhausted, focusLossStorageKey, pageStorageKey,
    submitting, submitError, attemptToken, demoMode = false,
    initialAudioDone = [], onPersistAudioDone, flushAnswers,
    initialReadingStarted = {}, initialReadingDone = [],
    onPersistReadingStart, onPersistReadingDone,
  } = props;
  const media = useMedia();
  const explanationMode = errorExplanationsEnabled(test.settings.examType)
    ? test.settings.errorExplanationMode ?? "off"
    : "off";
  const checkOnLeave = Boolean(attemptToken)
    && (explanationMode === "during" || explanationMode === "both");
  const numberScope = test.settings.questionNumberScope ?? "test";
  const oneQuestionPerPage = test.settings.oneQuestionPerPage !== false;
  const pages = useMemo(
    () => buildRunnerPages(test.sections, { oneQuestionPerPage, numberScope, examType: EXAM_TYPE }),
    [test.sections, oneQuestionPerPage, numberScope],
  );
  const totalSlotsCount = pages.reduce((sum, page) => sum + page.count, 0);
  const [index, setIndex] = usePersistentPageIndex(pages, pageStorageKey);
  const [confirming, setConfirming] = useState(false);
  const [moduleConfirmNext, setModuleConfirmNext] = useState<number | null>(null);
  const [audioDone, setAudioDone] = useState(() => new Set(initialAudioDone));
  const readingStartedAnnounced = useRef(new Set(Object.keys(initialReadingStarted)));
  const [readingDone, setReadingDone] = useState(() => new Set(initialReadingDone));
  const [readingLeft, setReadingLeft] = useState<Record<string, number>>({});
  const persistReadingStartRef = useRef(onPersistReadingStart);
  persistReadingStartRef.current = onPersistReadingStart;
  const persistReadingDoneRef = useRef(onPersistReadingDone);
  persistReadingDoneRef.current = onPersistReadingDone;
  const [autoPlayBlocked, setAutoPlayBlocked] = useState(false);
  const [listenNonce, setListenNonce] = useState(0);
  const [explanations, setExplanations] = useState<Record<string, string>>({});
  const [revealedPageKey, setRevealedPageKey] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [focusSlot, setFocusSlot] = useState<number | null>(null);
  const timed = Boolean(expiresAt)
    || Boolean(blockEndsAt)
    || Object.values(sectionEnds).some(Boolean)
    || Object.values(partEnds).some(Boolean)
    || Object.values(questionEnds).some(Boolean);
  const now = useNow(timed);
  const current = pages[Math.min(index, pages.length - 1)];
  const expired = useRef(false);
  const advanced = useRef(new Set<string>());
  const [speakingCompleted, setSpeakingCompleted] = useState<ReadonlySet<string>>(() => new Set());
  const blockAdvanced = useRef(false);
  const questionAdvanced = useRef(new Set<string>());
  const focusLossMax = test.settings.focusLossMaxWarnings ?? 0;
  const audioAutoStart = Boolean(test.settings.audioAutoStart);
  const videoAutoStart = Boolean(test.settings.videoAutoStart);
  const allowEarlySubmit = test.settings.allowEarlySubmit !== false;
  const autoAdvanceOnQuestionTimeout = Boolean(test.settings.autoAdvanceOnQuestionTimeout);
  const timedSectionTypes = test.settings.timeLimitSectionTypes ?? [];
  const numberFormat = normalizeQuestionNumberFormat(test.settings.questionNumberFormat);
  const focusGuard = useFocusLossGuard({
    enabled: focusLossMax > 0 && Boolean(onFocusLossExhausted),
    maxWarnings: focusLossMax > 0 ? focusLossMax : 1,
    storageKey: focusLossStorageKey ?? "iba-focus-loss",
    onExhausted: () => onFocusLossExhausted?.(),
  });

  useEffect(() => {
    document.querySelector<HTMLElement>('[data-runner-layout="custom"] .runner-scroll-body')
      ?.scrollTo({ top: 0 });
  }, [index, current?.key]);

  useEffect(() => {
    if (!current) {
      setFocusSlot(null);
      return;
    }
    setFocusSlot((prev) => (
      prev != null && prev >= current.start && prev <= current.end ? prev : current.start
    ));
  }, [current?.key, current?.start, current?.end]);

  useEffect(() => {
    if (!initialReadingDone.length) return;
    setReadingDone((prev) => {
      const next = new Set(prev);
      for (const id of initialReadingDone) next.add(id);
      return next;
    });
  }, [initialReadingDone]);

  useEffect(() => {
    if (!current) return;
    const timers: Array<ReturnType<typeof setInterval>> = [];
    const pending = current.questions.filter(
      (question) => questionReadingSeconds(question) > 0 && !readingDone.has(question.id),
    );
    for (const question of pending) {
      const total = questionReadingSeconds(question);
      if (!readingStartedAnnounced.current.has(question.id)) {
        readingStartedAnnounced.current.add(question.id);
        if (!demoMode) persistReadingStartRef.current?.(question.id);
      }
      const startedFromServer = initialReadingStarted[question.id]
        ? new Date(initialReadingStarted[question.id]).getTime()
        : NaN;
      const readingKey = pageStorageKey ? `${pageStorageKey}:read:${question.id}` : "";
      let started = Number.isFinite(startedFromServer) ? startedFromServer : NaN;
      if (!Number.isFinite(started) && readingKey) {
        const raw = sessionStorage.getItem(readingKey);
        const parsed = raw ? Number(raw) : NaN;
        if (Number.isFinite(parsed) && parsed > 0) started = parsed;
      }
      if (!Number.isFinite(started)) started = Date.now();
      if (readingKey) {
        try { sessionStorage.setItem(readingKey, String(started)); } catch { void 0; }
      }
      const timer = setInterval(() => {
        const left = total - Math.floor((Date.now() - started) / 1000);
        if (left <= 0) {
          if (!demoMode) persistReadingDoneRef.current?.(question.id);
          setReadingDone((currentDone) => new Set(currentDone).add(question.id));
          setReadingLeft((state) => {
            const next = { ...state };
            delete next[question.id];
            return next;
          });
          clearInterval(timer);
          return;
        }
        setReadingLeft((state) => ({ ...state, [question.id]: left }));
      }, 250);
      timers.push(timer);
    }
    return () => timers.forEach((timer) => clearInterval(timer));
  }, [current?.key, demoMode, readingDone, initialReadingStarted, pageStorageKey]);

  useEffect(() => {
    if (focusSlot == null || !current) return;
    const el = document.getElementById(`runner-slot-${current.key}-${focusSlot}`);
    if (!el) return;
    const scroller = el.closest(".runner-scroll-body");
    const card = el.closest(".runner-task-card");
    if (card instanceof HTMLElement) {
      card.scrollTop = 0;
    }
    if (scroller instanceof HTMLElement) {
      const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      scroller.scrollTo({ top, behavior: "smooth" });
    }
  }, [focusSlot, current]);

  const speakingAutoFlow = isSpeakingAutoFlow(EXAM_TYPE, current?.section, current?.questions);
  const audioDriven = Boolean(current && audioDrivenTimedPage(current));
  const gateQueue = useMemo(() => (current ? pageGateAudios(current) : []), [current]);
  const gateActiveKey = activeGateKey(gateQueue, audioDone);
  const examAudioOn = gateQueue.length > 0;

  const markAudioEnded = useCallback((key: string) => {
    if (!demoMode) onPersistAudioDone?.(key);
    setAudioDone((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, [demoMode, onPersistAudioDone]);

  const onAutoPlayBlocked = useCallback(() => setAutoPlayBlocked(true), []);

  useEffect(() => {
    if (!autoPlayBlocked) return;
    const unlock = () => {
      setAutoPlayBlocked(false);
      setListenNonce((value) => value + 1);
    };
    document.addEventListener("pointerdown", unlock, { once: true });
    return () => document.removeEventListener("pointerdown", unlock);
  }, [autoPlayBlocked]);

  const activeScopeBed = useMemo(() => {
    if (!current) return null;
    return resolveActiveScopeBed({
      section: current.section,
      part: current.part ?? null,
      onIntroPage: false,
    });
  }, [current]);
  const scopeBedTrack = useMemo(() => nextScopeBedTrack(activeScopeBed, audioDone), [activeScopeBed, audioDone]);
  const bedPending = Boolean(scopeBedTrack);
  const gateAutoPlay = (demoMode || audioAutoStart || audioDriven || speakingAutoFlow)
    && !autoPlayBlocked
    && !bedPending;

  const blockExamAudio = useMemo<ExamAudioBinding | undefined>(() => {
    if (!examAudioOn) return undefined;
    return {
      locked: true,
      autoPlay: gateAutoPlay,
      completed: audioDone,
      activeKey: gateActiveKey,
      remountToken: listenNonce,
      keyFor: (item) => (item.kind === "audio" && item.mediaId ? `block:${item.id}` : null),
      onEnded: markAudioEnded,
      onAutoPlayBlocked,
    };
  }, [examAudioOn, gateAutoPlay, audioDone, gateActiveKey, listenNonce, markAudioEnded, onAutoPlayBlocked]);

  const questionExamAudio = useCallback((questionId: string): ExamAudioBinding | undefined => {
    if (!examAudioOn) return undefined;
    return {
      locked: true,
      autoPlay: gateAutoPlay,
      completed: audioDone,
      activeKey: gateActiveKey,
      remountToken: listenNonce,
      keyFor: (item) => (item.kind === "audio" && item.mediaId ? `question:${questionId}:${item.id}` : null),
      onEnded: markAudioEnded,
      onAutoPlayBlocked,
      hidden: speakingAutoFlow,
    };
  }, [examAudioOn, gateAutoPlay, speakingAutoFlow, audioDone, gateActiveKey, listenNonce, markAudioEnded, onAutoPlayBlocked]);

  const sectionLeft = (id: string) => leftSeconds(sectionEnds[id], now);
  const partLeft = (id: string) => leftSeconds(partEnds[id], now);
  const questionLeft = (id: string) => leftSeconds(questionEnds[id], now);
  const sectionLocked = (id: string) => {
    const left = sectionLeft(id);
    return left !== null && left <= 0;
  };
  const partLocked = (id: string | null | undefined) => {
    if (!id) return false;
    const left = partLeft(id);
    return left !== null && left <= 0;
  };
  const inTimedBlock = timedSectionTypes.length === 0
    || (current != null && timedSectionTypes.includes(current.section.sectionType));
  const wholeTestLeft = expiresAt ? Math.ceil((new Date(expiresAt).getTime() - now) / 1000) : null;
  const blockLeft = blockEndsAt && inTimedBlock
    ? Math.ceil((new Date(blockEndsAt).getTime() - now) / 1000)
    : null;
  const testLeft = timedSectionTypes.length > 0 ? blockLeft : wholeTestLeft;

  useEffect(() => {
    if (!current) return;
    onEnterSection(current.section.id);
    if (current.part?.id) onEnterPart?.(current.part.id);
    const readyIds = current.questions
      .filter((question) => pageInteractionReady(current, gateQueue, audioDone, readingDone, question))
      .map((question) => question.id);
    if (readyIds.length) onEnterQuestions?.(readyIds);
  }, [current?.key, gateQueue, audioDone, readingDone, gateActiveKey, speakingAutoFlow, onEnterSection, onEnterPart, onEnterQuestions, current]);

  useEffect(() => {
    if (wholeTestLeft !== null && wholeTestLeft <= 0 && !expired.current) {
      expired.current = true;
      onExpire();
    }
  }, [wholeTestLeft, onExpire]);

  useEffect(() => {
    if (demoMode || blockLeft === null || blockLeft > 0 || blockAdvanced.current) return;
    blockAdvanced.current = true;
    const next = pages.findIndex((page) => !timedSectionTypes.includes(page.section.sectionType));
    if (next >= 0) {
      setIndex(next);
      return;
    }
    if (!expired.current) {
      expired.current = true;
      onExpire();
    }
  }, [blockLeft, demoMode, pages, timedSectionTypes, onExpire, setIndex]);

  useEffect(() => {
    if (demoMode || !current || !sectionLocked(current.section.id) || advanced.current.has(current.section.id)) return;
    advanced.current.add(current.section.id);
    const next = pages.findIndex((page) => page.sectionIndex > current.sectionIndex && !sectionLocked(page.section.id));
    if (next >= 0) setIndex(next);
  }, [now, current?.section.id, demoMode, pages, current?.sectionIndex, setIndex]);

  useEffect(() => {
    if (demoMode || !current || (!autoAdvanceOnQuestionTimeout && !audioDriven)) return;
    if (gateActiveKey !== null || bedPending) return;
    const pageTimed = (questionId: string) => Boolean(
      current.questions.find((item) => item.id === questionId)?.settings.timeLimitSeconds,
    );
    const expiredIds = current.questions
      .filter((question) => {
        if (!pageTimed(question.id)) return false;
        const left = questionLeft(question.id);
        return left !== null && left <= 0 && !questionAdvanced.current.has(question.id);
      })
      .map((question) => question.id);
    if (!expiredIds.length) return;
    expiredIds.forEach((id) => questionAdvanced.current.add(id));
    const allTimedDone = current.questions.every((question) => {
      if (!pageTimed(question.id)) return true;
      const left = questionLeft(question.id);
      return left !== null && left <= 0;
    });
    if (allTimedDone && index < pages.length - 1 && !speakingAutoFlow) {
      void (async () => {
        if (!demoMode && flushAnswers) await flushAnswers();
        setIndex(index + 1);
      })();
    }
  }, [now, current?.key, autoAdvanceOnQuestionTimeout, audioDriven, bedPending, demoMode, gateActiveKey, speakingAutoFlow, index, pages.length, flushAnswers, setIndex, current]);

  const canGoTo = (targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= pages.length) return false;
    if (demoMode || targetIndex >= index) return true;
    const target = pages[targetIndex];
    const from = pages[index];
    if (!target || !from) return false;
    const fromSection = from.section;
    const allowBackToSection = test.settings.allowBackToSection !== false;
    const allowBackToPart = (fromSection.allowBackToPart ?? test.settings.allowBackToPart) !== false;
    const allowBackToQuestions = (fromSection.allowBackToQuestions ?? test.settings.allowBackToQuestions) !== false;
    if (target.section.id !== from.section.id) return allowBackToSection;
    const targetPart = target.part?.id ?? null;
    const fromPart = from.part?.id ?? null;
    if (targetPart !== fromPart) return allowBackToPart;
    return allowBackToQuestions;
  };

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, next));
    if (!canGoTo(clamped)) return;
    setIndex(clamped);
  };

  const advanceTo = useCallback((next: number) => {
    void (async () => {
      if (!demoMode && flushAnswers) await flushAnswers();
      go(next);
    })();
  }, [demoMode, flushAnswers]);

  const handleAnswer = useCallback((questionId: string, answer: AnswerData) => {
    setExplanations((prev) => {
      if (!(questionId in prev)) return prev;
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    if (current?.key === revealedPageKey) setRevealedPageKey(null);
    onAnswer(questionId, answer);
  }, [onAnswer, current?.key, revealedPageKey]);

  const checkCurrentPage = useCallback(async (): Promise<boolean> => {
    if (!checkOnLeave || !attemptToken || !current) return false;
    if (revealedPageKey === current.key) return false;
    setChecking(true);
    try {
      const nextMap: Record<string, string> = { ...explanations };
      let showed = false;
      await Promise.all(current.questions.map(async (question) => {
        const result = await publicApi.checkAnswer(
          attemptToken,
          question.id,
          answers[question.id] ?? {},
        );
        if (result.explanation) {
          nextMap[question.id] = result.explanation;
          showed = true;
        } else {
          delete nextMap[question.id];
        }
      }));
      setExplanations(nextMap);
      setRevealedPageKey(current.key);
      return showed;
    } catch {
      setRevealedPageKey(current.key);
      return false;
    } finally {
      setChecking(false);
    }
  }, [checkOnLeave, attemptToken, current, revealedPageKey, explanations, answers]);

  const goChecked = useCallback((next: number) => {
    if (checking) return;
    if (next <= index || !checkOnLeave) {
      go(next);
      return;
    }
    void (async () => {
      const stayed = await checkCurrentPage();
      if (!stayed) go(next);
    })();
  }, [checking, index, checkOnLeave, checkCurrentPage]);

  const goNavPage = (page: RunnerPage | undefined) => {
    if (!page) return;
    const pageIndex = pages.indexOf(page);
    if (pageIndex < 0 || !canGoTo(pageIndex)) return;
    setFocusSlot(page.count > 0 ? page.start : null);
    goChecked(pageIndex);
  };

  const goToSlot = (slot: number, within: RunnerPage[]) => {
    const page = within.find((item) => slot >= item.start && slot <= item.end);
    if (!page) return;
    const pageIndex = pages.indexOf(page);
    if (pageIndex < 0 || !canGoTo(pageIndex)) return;
    setFocusSlot(slot);
    goChecked(pageIndex);
  };

  const unansweredSlots = pages.reduce((sum, page) => {
    let missing = 0;
    for (const question of page.questions) {
      const slots = questionSlotCount(question, EXAM_TYPE);
      for (let indexSlot = 0; indexSlot < slots; indexSlot += 1) {
        if (!isSlotAnswered(question, answers[question.id], indexSlot, EXAM_TYPE)) missing += 1;
      }
    }
    return sum + missing;
  }, 0);

  const currentSectionLeft = current ? sectionLeft(current.section.id) : null;
  const currentPartLeft = current?.part?.id ? partLeft(current.part.id) : null;
  const pageReadOnly = current && !demoMode
    ? sectionLocked(current.section.id) || partLocked(current.part?.id)
    : false;

  const sectionInstructions = current ? toInstructionDoc(current.section.instructions) : null;
  const partInstructions = current?.part ? toInstructionDoc(current.part.instructions) : null;
  const hasSectionInstr = sectionInstructions ? instructionHasContent(sectionInstructions) : false;
  const hasPartInstr = partInstructions ? instructionHasContent(partInstructions) : false;
  const hidePartInstructionsOnQuestions = Boolean(
    current?.part && partExampleFilled(current.part.example),
  );

  const onChromeNext = async () => {
    if (checking) return;
    const stayed = await checkCurrentPage();
    if (stayed) return;
    if (index < pages.length - 1) {
      if (needsForwardConfirm(index, index + 1, pages, test.settings, demoMode)) {
        setModuleConfirmNext(index + 1);
        return;
      }
      goChecked(index + 1);
    } else setConfirming(true);
  };

  const showBack = showRunnerBack(index, canGoTo);
  const lastPageReady = gateActiveKey === null
    && !(speakingAutoFlow && current && !speakingPageRecorded(current.questions, answers, speakingCompleted));
  const showForward = showRunnerForward(
    index,
    pages.length,
    canGoTo,
    index >= pages.length - 1 ? lastPageReady : gateActiveKey === null,
    demoMode,
  );
  const navButtonSize = runnerChromeNavButtonSize(demoMode);

  const sectionHeaderSeconds = currentSectionLeft !== null
    ? currentSectionLeft
    : (demoMode && current?.section && limitSecondsFromSection(current.section) > 0 && sectionEnds[current.section.id] == null
      ? limitSecondsFromSection(current.section)
      : null);
  const partHeaderSeconds = currentPartLeft !== null
    ? currentPartLeft
    : (demoMode && current?.part && partLimitSeconds(current.part) > 0 && current.part.id && partEnds[current.part.id] == null
      ? partLimitSeconds(current.part)
      : null);

  const questionHeaderSeconds = current ? (() => {
    const lefts = current.questions
      .map((question) => questionLeft(question.id))
      .filter((left): left is number => left !== null && left > 0);
    return lefts.length ? Math.max(...lefts) : null;
  })() : null;

  const headerTimers = (
    <Group gap="md" wrap="nowrap">
      {sectionHeaderSeconds !== null && sectionHeaderSeconds > 0 ? (
        <Countdown label="Section" seconds={sectionHeaderSeconds} digitsOnly onDark />
      ) : null}
      {partHeaderSeconds !== null && partHeaderSeconds > 0 ? (
        <Countdown label="Part" seconds={partHeaderSeconds} digitsOnly onDark />
      ) : null}
      {questionHeaderSeconds !== null && questionHeaderSeconds > 0 ? (
        <Countdown label="Question" seconds={questionHeaderSeconds} digitsOnly onDark />
      ) : null}
      {testLeft !== null ? <Countdown label="Test" seconds={testLeft} digitsOnly onDark /> : null}
    </Group>
  );

  const headerScopeTitle = current
    ? [current.section.title.trim(), current.part?.title?.trim()].filter(Boolean).join(" | ")
    : test.title;
  const headerLeading = (
    <Text
      fw={600}
      lineClamp={1}
      style={{
        fontSize: "var(--type-body, 1rem)",
        lineHeight: "var(--mantine-line-height-md)",
        whiteSpace: "nowrap",
        color: "inherit",
      }}
    >
      {headerScopeTitle}
    </Text>
  );

  const renderScopeFeed = (items: ReturnType<typeof scopeItems>) => {
    const filled = items.filter(contentItemFilled);
    if (!filled.length) return null;
    return (
      <Box className="custom-runner-material-card iba-test-copy">
        <ContentFeedView items={items} examAudio={blockExamAudio} />
      </Box>
    );
  };

  const renderQuestionCards = (): ReactNode => {
    if (!current) return null;
    let start = current.start;
    let lastBlockId: string | null = current.block?.id ?? null;
    const nodes: ReactNode[] = [];
    const suppressQuestionsRangeHeading = !questionNumbersVisible(numberFormat);

    if (current.block) {
      nodes.push(
        <CustomMaterialCard
          key={`block-${current.block.id}`}
          instructions={toInstructionDoc(current.block.instructions)}
          items={blockItems(current.block)}
          examAudio={blockExamAudio}
          playbackKey={media.playbackScope ? `iba-plays:${media.playbackScope}:block:${current.block.id}` : undefined}
        />,
      );
    }

    for (const question of current.questions) {
      const count = questionSlotCount(question, EXAM_TYPE);
      const questionStart = start;
      start += count;
      const qLeft = questionLeft(question.id);
      const qLocked = qLeft !== null && qLeft <= 0;
      const timedQuestion = Boolean(question.settings.timeLimitSeconds);
      const audioPending = timedQuestion && examAudioOn && !questionAudioReady(gateQueue, audioDone, question)
        && questionEnds[question.id] == null;
      const speakingQuestion = engineOf(question.type) === "SPEAKING";
      const readingSeconds = questionReadingSeconds(question);
      const readingActive = readingSeconds > 0 && !readingDone.has(question.id);
      const blockId = question.materialBlockId ?? null;
      if (!current.block && blockId && blockId !== lastBlockId) {
        lastBlockId = blockId;
        const block = current.section.materialBlocks?.find((item) => item.id === blockId) ?? null;
        if (block) {
          nodes.push(
            <CustomMaterialCard
              key={`block-${blockId}`}
              instructions={toInstructionDoc(block.instructions)}
              items={blockItems(block)}
              examAudio={blockExamAudio}
              playbackKey={media.playbackScope ? `iba-plays:${media.playbackScope}:block:${block.id}` : undefined}
            />,
          );
        }
      }

      nodes.push(
        <Box
          key={question.id}
          id={`runner-slot-${current.key}-${questionStart}`}
          className="custom-runner-question-card"
        >
          <Stack gap="sm">
            {audioPending ? <SettingsHint>The timer starts after the audio</SettingsHint> : null}
            {qLeft !== null && qLeft > 0 ? <Countdown label="Question" seconds={qLeft} /> : null}
            {qLocked ? <Alert color="yellow" variant="light" p="xs">Time for this question is up</Alert> : null}
            <QuestionPlayer
              question={question}
              kicker={formatQuestionRange(questionStart, count, numberFormat)}
              answer={answers[question.id] ?? {}}
              onAnswer={(answer) => handleAnswer(question.id, answer)}
              readOnly={!demoMode && (pageReadOnly || (qLocked && !speakingQuestion))}
              startNumber={questionStart}
              numberFormat={numberFormat}
              examType={EXAM_TYPE}
              examAudio={questionExamAudio(question.id)}
              hideQuestionsHeading={suppressQuestionsRangeHeading}
              headingBelowInstructions={speakingAutoFlow}
              autoPlayTaskVideo={shouldAutoPlayQuestionTaskVideo(false, question, speakingAutoFlow, videoAutoStart)}
              speakingAutoFlow={speakingAutoFlow}
              speakingPromptReady={speakingPromptCanStart(current, question, audioDone, readingDone, demoMode)}
              speakingReadingRemaining={
                speakingAutoFlow && speakingQuestion && readingActive
                  ? (readingLeft[question.id] ?? readingSeconds)
                  : undefined
              }
              onSpeakingComplete={() => {
                setSpeakingCompleted((prev) => new Set(prev).add(question.id));
                if (index < pages.length - 1) advanceTo(index + 1);
              }}
              demoMode={demoMode}
            />
            {explanations[question.id] ? (
              <Alert className="question-explanation" color="orange" variant="light" p="sm">
                <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>{explanations[question.id]}</Text>
              </Alert>
            ) : null}
          </Stack>
        </Box>,
      );
    }
    return nodes;
  };

  const scopeBedAudioNode = scopeBedTrack ? (
    <Box style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0, pointerEvents: "none" }}>
      <LimitedAudio
        key={scopeBedTrack.key}
        src={media.asset(scopeBedTrack.mediaId)}
        limit={0}
        label="Background"
        locked
        playEnabled
        autoPlay={(demoMode || audioAutoStart || audioDriven || speakingAutoFlow) && !autoPlayBlocked}
        completed={audioDone.has(scopeBedTrack.key)}
        onEnded={() => {
          markAudioEnded(scopeBedTrack.key);
          gateKeysSharingMedia(gateQueue, scopeBedTrack.mediaId).forEach(markAudioEnded);
        }}
        onAutoPlayBlocked={onAutoPlayBlocked}
      />
    </Box>
  ) : null;

  const submitSummary = unansweredSlots === 0
    ? "You have answered all the questions. You will not be able to change your answers after submitting."
    : `Unanswered: ${unansweredSlots}/${totalSlotsCount}. You will not be able to change your answers after submitting.`;

  const pageNav = current && !confirming && (showBack || showForward) ? (
    <Group justify="flex-end" gap="md" wrap="nowrap">
      {showBack ? (
        <Button size={navButtonSize} variant="default" onClick={() => go(index - 1)}>
          Back
        </Button>
      ) : null}
      {showForward ? (
        <Button size={navButtonSize} color="iba" loading={checking} onClick={() => void onChromeNext()}>
          {index < pages.length - 1 ? "Next" : "Submit"}
        </Button>
      ) : null}
    </Group>
  ) : null;

  const demoQuestionNav = demoMode ? (
    <RunnerDemoQuestionNav
      pages={pages}
      current={current}
      answers={answers}
      examType={EXAM_TYPE}
      numberFormat={numberFormat}
      focusSlot={focusSlot}
      canGoTo={canGoTo}
      onGoToPage={goNavPage}
      onGoToSlot={goToSlot}
    />
  ) : null;

  const taskBody = (
    <Stack gap="sm" className="custom-runner-column">
      {saveError ? (
        <Alert color="red" variant="light" role="alert">
          {saveError}. Your answers will be saved automatically when the connection is restored
        </Alert>
      ) : null}
      {!current ? <Text c="dimmed">This test has no questions</Text> : null}
      {current && pageReadOnly ? (
        <Alert color="yellow" variant="light" role="status">
          {sectionLocked(current.section.id)
            ? "Time for this section is up. You can no longer change your answers in it"
            : "Time for this part is up. You can no longer change your answers in it"}
        </Alert>
      ) : null}
      {scopeBedAudioNode}
      {current ? (
        <>
          <Box className="custom-runner-pane">
            <IeltsScopeHeading
              sectionTitle={current.section.title}
              partTitle={current.part?.title}
              sectionInstructions={hasSectionInstr ? sectionInstructions : null}
              partInstructions={hasPartInstr ? partInstructions : null}
              showPartInstructions={!hidePartInstructionsOnQuestions}
            />
          </Box>
          {current.part && partExampleFilled(current.part.example) ? (
            <Box className="custom-runner-pane">
              <PartExampleView example={current.part.example} framed />
            </Box>
          ) : null}
          {renderScopeFeed(scopeItems(current.section))}
          {current.part ? renderScopeFeed(scopeItems(current.part)) : null}
          <Stack gap="sm" className="custom-runner-pane">
            {renderQuestionCards()}
          </Stack>
          {!demoMode && index < pages.length - 1 && allowEarlySubmit && !confirming ? (
            <Group justify="flex-end" w="100%">
              <Button
                variant="subtle"
                size="compact-sm"
                loading={checking}
                onClick={() => {
                  void (async () => {
                    const stayed = await checkCurrentPage();
                    if (!stayed) setConfirming(true);
                  })();
                }}
              >
                Finish test early
              </Button>
            </Group>
          ) : null}
        </>
      ) : null}
    </Stack>
  );

  return (
    <Box
      data-runner-layout="custom"
      style={{
        minHeight: "100vh",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--color-page)",
        overflow: "hidden",
      }}
    >
      <Box
        className="custom-runner-shell"
        style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        <ToeflTakeShell
          layout="toeic"
          embedded
          fillHeight
          demoNav={demoQuestionNav}
          headerLeading={headerLeading}
          headerChildren={headerTimers}
          cardFooter={pageNav}
        >
          {taskBody}
        </ToeflTakeShell>
      </Box>
      <Modal
        opened={focusGuard.warningOpen}
        onClose={focusGuard.dismissWarning}
        title="Do not leave the test page"
        centered
      >
        <Stack gap="md">
          <Text c="dimmed">
            You switched to another tab or window. Warning {focusGuard.count} of {focusLossMax}.
            {focusGuard.count >= focusLossMax - 1
              ? " If you leave again, your answers will be submitted automatically"
              : " Stay on the test page until you finish"}
          </Text>
          <Group justify="flex-end">
            <Button color="iba" onClick={focusGuard.dismissWarning}>OK</Button>
          </Group>
        </Stack>
      </Modal>
      {confirming ? (
        <ConfirmDialog
          open
          title="Submit your answers?"
          confirmLabel="Submit"
          cancelLabel="Cancel"
          busyLabel="Submitting…"
          busy={submitting}
          error={submitError}
          onConfirm={onSubmit}
          onClose={() => {
            if (!submitting) setConfirming(false);
          }}
        >
          {submitSummary}
        </ConfirmDialog>
      ) : null}
      <ScopeLeaveDialog
        current={current}
        next={moduleConfirmNext != null ? pages[moduleConfirmNext] : null}
        open={moduleConfirmNext != null}
        onConfirm={() => {
          if (moduleConfirmNext != null) {
            go(moduleConfirmNext);
          }
          setModuleConfirmNext(null);
        }}
        onClose={() => setModuleConfirmNext(null)}
      />
    </Box>
  );
}