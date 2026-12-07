import { describe, expect, it } from "vitest";
import { shouldForceResumeLockedAudio } from "./limitedAudioPlayback";

describe("shouldForceResumeLockedAudio", () => {
  it("resumes a pause in the middle of locked playback", () => {
    expect(shouldForceResumeLockedAudio({
      started: true,
      finished: false,
      currentTime: 4,
      duration: 24,
    })).toBe(true);
  });

  it("does not restart when pause races with ended at the tail", () => {
    expect(shouldForceResumeLockedAudio({
      started: true,
      finished: false,
      currentTime: 23.9,
      duration: 24,
    })).toBe(false);
  });

  it("does not resume after onEnded", () => {
    expect(shouldForceResumeLockedAudio({
      started: true,
      finished: true,
      currentTime: 24,
      duration: 24,
    })).toBe(false);
  });

  it("does not resume before playback has started", () => {
    expect(shouldForceResumeLockedAudio({
      started: false,
      finished: false,
      currentTime: 0,
      duration: 24,
    })).toBe(false);
  });
});
