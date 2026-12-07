const END_EPSILON_SECONDS = 0.35;

export function shouldForceResumeLockedAudio(input: {
  started: boolean;
  finished: boolean;
  currentTime: number;
  duration: number;
}): boolean {
  if (!input.started || input.finished) {
    return false;
  }
  if (input.duration > 0 && input.currentTime >= input.duration - END_EPSILON_SECONDS) {
    return false;
  }
  return true;
}
