export type RunnerChromeNavButtonSize = "sm" | "md";

export function runnerChromeNavButtonSize(demoMode: boolean): RunnerChromeNavButtonSize {
  return demoMode ? "sm" : "md";
}

export function showRunnerBack(index: number, canGoTo: (targetIndex: number) => boolean): boolean {
  return index > 0 && canGoTo(index - 1);
}

export function showRunnerForward(
  index: number,
  pageCount: number,
  canGoTo: (targetIndex: number) => boolean,
  allowNextStep = true,
  demoMode = false,
): boolean {
  if (demoMode) {
    if (index >= pageCount - 1) {
      return pageCount > 0;
    }
    return canGoTo(index + 1);
  }
  if (index >= pageCount - 1) {
    return allowNextStep;
  }
  return allowNextStep && canGoTo(index + 1);
}