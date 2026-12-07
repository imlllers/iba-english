import type { PublicTestSettings } from "@/entities/test/types";
import type { RunnerPage } from "./runnerPages";

export function willBlockReturn(
  nextPage: RunnerPage,
  previousPage: RunnerPage,
  settings: PublicTestSettings,
): boolean {
  const allowBackToSection = settings.allowBackToSection !== false;
  const fromSection = nextPage.section;
  const allowBackToPart = (fromSection.allowBackToPart ?? settings.allowBackToPart) !== false;
  const allowBackToQuestions = (fromSection.allowBackToQuestions ?? settings.allowBackToQuestions) !== false;

  if (previousPage.section.id !== nextPage.section.id) {
    return !allowBackToSection;
  }
  const previousPart = previousPage.part?.id ?? null;
  const nextPart = nextPage.part?.id ?? null;
  if (previousPart !== nextPart) {
    const enteringFirstPartInSection = nextPage.section.id === previousPage.section.id
      && previousPart === null
      && nextPart !== null;
    if (enteringFirstPartInSection) {
      return false;
    }
    return !allowBackToPart;
  }
  return !allowBackToQuestions;
}

export function needsForwardConfirm(
  currentIndex: number,
  nextIndex: number,
  pages: RunnerPage[],
  settings: PublicTestSettings,
  demoMode: boolean,
): boolean {
  if (demoMode || nextIndex <= currentIndex || nextIndex >= pages.length) {
    return false;
  }
  const next = pages[nextIndex];
  const current = pages[currentIndex];
  if (!next || !current) {
    return false;
  }
  const sameSection = current.section.id === next.section.id;
  const samePart = (current.part?.id ?? null) === (next.part?.id ?? null);
  if (sameSection && samePart) {
    return false;
  }
  return willBlockReturn(next, current, settings);
}

function namedScope(title: string | null | undefined, fallback: string) {
  const trimmed = title?.trim();
  return trimmed || fallback;
}

export function forwardConfirmCopy(current: RunnerPage, next: RunnerPage) {
  const leaving = namedScope(current.part?.title, namedScope(current.section.title, "this part"));
  const starting = namedScope(next.part?.title, namedScope(next.section.title, "the next part"));
  return {
    title: `End of ${leaving}`,
    body: `This is the end of ${leaving}. You will not be able to come back to it after you start ${starting}`,
    confirmLabel: "Continue",
    cancelLabel: "Return",
  };
}