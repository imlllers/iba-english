import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { withNormalizedSettings } from "@/entities/test/settings";
import type { PublicTest } from "@/entities/test/types";
import { MediaProvider, type MediaResolver } from "@/features/question-types/media/MediaContext";
import { EquipmentCheck } from "@/features/test-taking/equipment-check/EquipmentCheck";
import { equipmentCheckContinueLabel, equipmentCheckLayout, equipmentCheckSteps } from "@/features/test-taking/equipment-check/equipmentCheckFlow";
import { equipmentCheckForTest } from "@/features/test-taking/equipment-check/equipmentCheckNeeds";
import { TestIntro } from "@/features/test-taking/TestIntro";
import { TestRunner } from "@/features/test-taking/TestRunner";
import { partLimitSeconds } from "@/features/test-taking/partTiming";
import { limitSecondsFromSection } from "@/shared/lib/durationMmSs";
import { attemptMediaUrl, publicApi } from "@/features/test-taking/publicApi";
import { waitForSpeakingUploads } from "@/features/question-types/engines/speaking/speakingUploadQueue";
import { attemptStorageKey } from "@/features/test-taking/attemptLeaveLock";
import { useAnswerSaver } from "@/features/test-taking/useAnswerSaver";
import { useTestLeaveGuard } from "@/features/test-taking/useTestLeaveGuard";
import { clearTestPageProgress, isNavigationReload } from "@/features/test-taking/testPageProgress";
import { ApiError } from "@/shared/api/client";
import { TakeStatusPage } from "@/features/test-taking/TakeStatusPage";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Loading } from "@/shared/ui/Loading";

type Running = { token: string; test: PublicTest; expiresAt: string | null; blockEndsAt: string | null };

function withoutNullEnds(ends?: Record<string, string | null>) {
  const next: Record<string, string | null> = {};
  if (!ends) {
    return next;
  }
  for (const [id, value] of Object.entries(ends)) {
    if (value) {
      next[id] = value;
    }
  }
  return next;
}

const opensDayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });
const opensTimeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });

function formatTestOpensAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Ask your teacher when the test is available";
  }
  return `You can begin on ${opensDayFormat.format(date)} at ${opensTimeFormat.format(date)}`;
}

export function TakeTestPage() {
  const { publicToken = "" } = useParams();
  const navigate = useNavigate();
  const [running, setRunning] = useState<Running | null>(null);
  const storedAttemptKey = attemptStorageKey(publicToken);
  const [resuming, setResuming] = useState(
    () => Boolean(localStorage.getItem(storedAttemptKey)) && isNavigationReload(),
  );
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [participant, setParticipant] = useState<{ name: string; email: string } | null>(null);
  const [checkStepIndex, setCheckStepIndex] = useState<number | null>(null);
  const [sectionEnds, setSectionEnds] = useState<Record<string, string | null>>({});
  const [partEnds, setPartEnds] = useState<Record<string, string | null>>({});
  const [questionEnds, setQuestionEnds] = useState<Record<string, string | null>>({});
  const [audioDone, setAudioDone] = useState<string[]>([]);
  const [readingStarted, setReadingStarted] = useState<Record<string, string>>({});
  const [readingDone, setReadingDone] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const entered = useRef(new Set<string>());
  const enteredParts = useRef(new Set<string>());
  const enteredQuestions = useRef(new Set<string>());
  const partPauseKey = useRef(new Map<string, string>());
  const submitted = useRef(false);
  const token = running?.token ?? null;

  const intro = useQuery({
    queryKey: ["public-test", publicToken],
    queryFn: () => publicApi.test(publicToken),
    enabled: !running && !resuming,
    retry: false,
  });

  const submit = useCallback(async (attemptToken: string, options?: { accessClosed?: boolean }) => {
    if (submitted.current) {
      return;
    }
    submitted.current = true;
    setSubmitting(true);
    setSubmitError("");
    try {
      await publicApi.submit(attemptToken);
      localStorage.removeItem(storedAttemptKey);
      clearTestPageProgress(`iba-page:${attemptToken}`);
      sessionStorage.removeItem(`iba-focus-loss:${attemptToken}`);
      setRunning(null);
      navigate(`/attempt/${attemptToken}/result`, {
        replace: true,
        state: options?.accessClosed ? { accessClosed: true } : undefined,
      });
    } catch (failure) {
      submitted.current = false;
      setSubmitError("Could not submit your answers. Check your connection and try again");
    } finally {
      setSubmitting(false);
    }
  }, [navigate, storedAttemptKey]);

  const onFinal = useCallback((code: string) => {
    if (token && (code === "TIME_EXPIRED" || code === "ALREADY_SUBMITTED" || code === "ACCESS_CLOSED")) {
      void submit(token, { accessClosed: code === "ACCESS_CLOSED" });
    }
  }, [token, submit]);

  const saver = useAnswerSaver(token, onFinal);
  const pageProgressKey = running ? `iba-page:${running.token}` : undefined;
  const leaveGuard = useTestLeaveGuard(pageProgressKey, Boolean(running) && !submitting);
  const persistAnswers = useCallback(async () => {
    await waitForSpeakingUploads();
    return saver.flush();
  }, [saver.flush]);

  const accessUntil = running?.test.settings.availableUntil ?? null;

  useEffect(() => {
    if (!running || !accessUntil) {
      return;
    }
    const close = () => {
      void persistAnswers().finally(() => void submit(running.token, { accessClosed: true }));
    };
    const delay = new Date(accessUntil).getTime() - Date.now();
    if (delay <= 0) {
      close();
      return;
    }
    const timer = window.setTimeout(close, delay);
    return () => window.clearTimeout(timer);
  }, [running, accessUntil, persistAnswers, submit]);

  const applyResumedAttempt = useCallback((attemptToken: string, attempt: Awaited<ReturnType<typeof publicApi.resume>>) => {
    saver.setAnswers(Object.fromEntries(attempt.answers.map((item) => [item.questionId, item.answerData ?? {}])));
    setRunning({
      token: attemptToken,
      test: attempt.test,
      expiresAt: attempt.expiresAt,
      blockEndsAt: attempt.blockEndsAt ?? null,
    });
    const sections = withoutNullEnds(attempt.sectionEnds);
    const parts = withoutNullEnds(attempt.partEnds);
    const questions = withoutNullEnds(attempt.questionEnds);
    setSectionEnds(sections);
    setPartEnds(parts);
    setQuestionEnds(questions);
    Object.keys(sections).forEach((id) => entered.current.add(id));
    Object.keys(parts).forEach((id) => enteredParts.current.add(id));
    Object.keys(questions).forEach((id) => enteredQuestions.current.add(id));
    setAudioDone(attempt.audioDone ?? []);
    setReadingStarted(attempt.reading?.started ?? {});
    setReadingDone(attempt.reading?.done ?? []);
    setCheckStepIndex(null);
    setParticipant(null);
    setStartError("");
  }, [saver]);

  useEffect(() => {
    if (!resuming) {
      return;
    }
    const stored = localStorage.getItem(storedAttemptKey);
    if (!stored) {
      setResuming(false);
      return;
    }
    publicApi.resume(stored).then(
      (attempt) => {
        localStorage.setItem(storedAttemptKey, stored);
        applyResumedAttempt(stored, attempt);
        setResuming(false);
      },
      () => {
        localStorage.removeItem(storedAttemptKey);
        setResuming(false);
      },
    );
  }, [applyResumedAttempt, resuming, storedAttemptKey]);

  const media = useMemo<MediaResolver | null>(() => token ? {
    asset: (id) => attemptMediaUrl(token, id),
    recording: (id) => attemptMediaUrl(token, id),
    upload: async (blob, name) => (await publicApi.uploadRecording(token, blob, name)).id,
    playbackScope: token,
  } : null, [token]);

  const enterSection = useCallback((sectionId: string) => {
    if (!running || entered.current.has(sectionId)) {
      return;
    }
    const section = running.test.sections.find((item) => item.id === sectionId);
    const blockTypes = running.test.settings.timeLimitSectionTypes ?? [];
    const needsBlock = blockTypes.length > 0
      && Boolean(running.test.settings.timeLimitMinutes)
      && section != null
      && blockTypes.includes(section.sectionType);
    const sectionLimit = section ? limitSecondsFromSection(section) : 0;
    if (sectionLimit <= 0 && !needsBlock) {
      return;
    }
    entered.current.add(sectionId);
    publicApi.startSection(running.token, sectionId).then(
      (result) => {
        if (sectionLimit > 0) {
          setSectionEnds((current) => ({ ...current, [sectionId]: result.endsAt }));
        }
        if (result.blockEndsAt) {
          setRunning((current) => (current ? { ...current, blockEndsAt: result.blockEndsAt ?? null } : current));
        }
      },
      () => entered.current.delete(sectionId),
    );
  }, [running]);

  const enterPart = useCallback((partId: string) => {
    if (!running || enteredParts.current.has(partId)) {
      return;
    }
    const part = running.test.sections.flatMap((section) => section.parts ?? []).find((item) => item.id === partId);
    if (partLimitSeconds(part) <= 0) {
      return;
    }
    enteredParts.current.add(partId);
    publicApi.startPart(running.token, partId).then(
      (result) => setPartEnds((current) => ({ ...current, [partId]: result.endsAt })),
      () => enteredParts.current.delete(partId),
    );
  }, [running]);

  const pausePart = useCallback((partId: string, meta?: { audioKey: string; durationSeconds?: number }) => {
    if (!running || !meta?.audioKey) {
      return;
    }
    if (partPauseKey.current.get(partId) === meta.audioKey) {
      return;
    }
    partPauseKey.current.set(partId, meta.audioKey);
    publicApi.pausePart(running.token, partId, meta).then(
      (result) => setPartEnds((current) => ({ ...current, [partId]: result.endsAt })),
      () => undefined,
    );
  }, [running]);

  const resumePart = useCallback((partId: string) => {
    if (!running || !partPauseKey.current.has(partId)) {
      return;
    }
    partPauseKey.current.delete(partId);
    publicApi.resumePart(running.token, partId).then(
      (result) => setPartEnds((current) => ({ ...current, [partId]: result.endsAt })),
    );
  }, [running]);

  const enterQuestions = useCallback((questionIds: string[]) => {
    if (!running) {
      return;
    }
    for (const questionId of questionIds) {
      if (enteredQuestions.current.has(questionId)) {
        continue;
      }
      const question = running.test.sections.flatMap((section) => section.questions).find((item) => item.id === questionId);
      if (!question?.settings?.timeLimitSeconds) {
        continue;
      }
      enteredQuestions.current.add(questionId);
      publicApi.startQuestion(running.token, questionId).then(
        (result) => setQuestionEnds((current) => ({ ...current, [questionId]: result.endsAt })),
        () => enteredQuestions.current.delete(questionId),
      );
    }
  }, [running]);

  const onPersistReadingStart = useCallback((questionId: string) => {
    if (!token) {
      return;
    }
    setReadingStarted((prev) => {
      if (prev[questionId]) {
        return prev;
      }
      return { ...prev, [questionId]: new Date().toISOString() };
    });
    void publicApi.markReadingStart(token, questionId);
  }, [token]);

  const onPersistReadingDone = useCallback((questionId: string) => {
    if (!token) {
      return;
    }
    setReadingDone((prev) => (prev.includes(questionId) ? prev : [...prev, questionId]));
    void publicApi.markReadingDone(token, questionId);
  }, [token]);

  const forgetStoredAttempt = () => {
    const previous = localStorage.getItem(storedAttemptKey);
    if (!previous) {
      return;
    }
    localStorage.removeItem(storedAttemptKey);
    clearTestPageProgress(`iba-page:${previous}`);
    sessionStorage.removeItem(`iba-focus-loss:${previous}`);
    const playsPrefix = `iba-plays:${previous}:`;
    Object.keys(localStorage)
      .filter((key) => key.startsWith(playsPrefix))
      .forEach((key) => localStorage.removeItem(key));
  };

  const startAttempt = async (name: string, email: string) => {
    setStarting(true);
    setStartError("");
    try {
      forgetStoredAttempt();
      const attempt = await publicApi.start(publicToken, name, email);
      localStorage.setItem(storedAttemptKey, attempt.attemptToken);
      clearTestPageProgress(`iba-page:${attempt.attemptToken}`);
      saver.setAnswers({});
      setRunning({
        token: attempt.attemptToken,
        test: attempt.test,
        expiresAt: attempt.expiresAt,
        blockEndsAt: attempt.blockEndsAt ?? null,
      });
      setAudioDone(attempt.audioDone ?? []);
      setReadingStarted(attempt.reading?.started ?? {});
      setReadingDone(attempt.reading?.done ?? []);
      setCheckStepIndex(null);
      setParticipant(null);
    } catch (failure) {
      setStartError(failure instanceof ApiError && failure.status < 500 ? "This test cannot be started. Check the details and try again" : "Could not start the test. Check your connection and try again");
      setCheckStepIndex(null);
    } finally {
      setStarting(false);
    }
  };

  const onIntroStart = (name: string, email: string) => {
    const test = intro.data;
    if (!test) {
      return;
    }
    const needs = equipmentCheckForTest(test);
    const steps = equipmentCheckSteps(needs.checkPlayback, needs.checkMicrophone);
    setParticipant({ name, email });
    if (steps.length === 0) {
      void startAttempt(name, email);
      return;
    }
    setCheckStepIndex(0);
  };

  const onEquipmentContinue = () => {
    const test = intro.data;
    if (!test || !participant || checkStepIndex === null) {
      return;
    }
    const needs = equipmentCheckForTest(test);
    const steps = equipmentCheckSteps(needs.checkPlayback, needs.checkMicrophone);
    if (checkStepIndex >= steps.length - 1) {
      void startAttempt(participant.name, participant.email);
      return;
    }
    setCheckStepIndex(checkStepIndex + 1);
  };

  if (running && media) {
    return (
      <MediaProvider value={media}>
        <ConfirmDialog
          open={leaveGuard.leaveOpen}
          title="Leave the test?"
          cancelLabel="Cancel"
          confirmLabel="Leave"
          onConfirm={leaveGuard.confirmLeave}
          onClose={leaveGuard.cancelLeave}
        >
          If you leave now, your progress will be lost and the test will start again from the beginning.
        </ConfirmDialog>
        <TestRunner
          test={running.test}
          answers={saver.answers}
          onAnswer={saver.setAnswer}
          saveError={saver.error}
          expiresAt={running.expiresAt}
          blockEndsAt={running.blockEndsAt}
          sectionEnds={sectionEnds}
          partEnds={partEnds}
          questionEnds={questionEnds}
          onEnterSection={enterSection}
          onEnterPart={enterPart}
          onPausePart={pausePart}
          onResumePart={resumePart}
          onEnterQuestions={enterQuestions}
          submitting={submitting}
          submitError={submitError}
          attemptToken={running.token}
          focusLossStorageKey={`iba-focus-loss:${running.token}`}
          pageStorageKey={`iba-page:${running.token}`}
          initialAudioDone={audioDone}
          onPersistAudioDone={(key) => {
            if (running.token) {
              void publicApi.markAudioDone(running.token, key);
            }
          }}
          initialReadingStarted={readingStarted}
          initialReadingDone={readingDone}
          onPersistReadingStart={onPersistReadingStart}
          onPersistReadingDone={onPersistReadingDone}
          onExpire={() => void persistAnswers().finally(() => void submit(running.token))}
          onFocusLossExhausted={() => void persistAnswers().finally(() => void submit(running.token))}
          flushAnswers={persistAnswers}
          onSubmit={() => {
            setSubmitting(true);
            setSubmitError("");
            void persistAnswers().then((saved) => {
              if (saved) {
                void submit(running.token);
                return;
              }
              setSubmitting(false);
              setSubmitError("Not all answers were saved. Check your internet connection and press “Submit” again");
            });
          }}
        />
      </MediaProvider>
    );
  }

  if (resuming || intro.isLoading) {
    return <Loading fullPage text="Loading the test…" />;
  }

  if (intro.isError || !intro.data) {
    const apiError = intro.error instanceof ApiError ? intro.error : null;
    const code = apiError?.code ?? "";
    const title = code === "NOT_OPEN" ? "This test is not available yet" : code === "CLOSED" ? "The test is closed" : "The test is unavailable";
    const opensAt = apiError?.fields.availableFrom;
    const body = code === "NOT_OPEN"
      ? (opensAt ? formatTestOpensAt(opensAt) : "Ask your teacher when the test is available")
      : code === "CLOSED"
        ? "The test is no longer available"
        : "The link has expired or the test is no longer published. Ask your teacher for a new link";
    return (
      <TakeStatusPage
        title={title}
        examType={apiError?.fields.examType}
        examPreset={apiError?.fields.examPreset}
      >
        {body}
      </TakeStatusPage>
    );
  }

  const test = withNormalizedSettings(intro.data);
  const needs = equipmentCheckForTest(test);
  const checkSteps = equipmentCheckSteps(needs.checkPlayback, needs.checkMicrophone);
  const checkLayout = equipmentCheckLayout(test.settings.examType);

  if (checkStepIndex !== null && checkSteps[checkStepIndex]) {
    const kind = checkSteps[checkStepIndex];
    return (
      <EquipmentCheck
        key={`${checkLayout}-${kind}-${checkStepIndex}`}
        kind={kind}
        layout={checkLayout}
        continueLabel={equipmentCheckContinueLabel(checkStepIndex, checkSteps)}
        starting={starting}
        onContinue={onEquipmentContinue}
      />
    );
  }

  return (
    <TestIntro
      test={test}
      starting={starting}
      error={startError}
      submitLabel={checkSteps.length > 0 ? "Continue" : "Start test"}
      onStart={onIntroStart}
    />
  );
}
