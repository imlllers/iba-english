import type { PublicSection, SectionPart } from "@/entities/test/types";
import {
  contentBedQueue,
  scopeHasContentBedAudio,
} from "@/features/question-types/content/scopeContentAudio";
import { scopeItems } from "@/features/question-types/content/contentItems";

export type ActiveScopeBed = {
  scopeKey: "section" | "part";
  scopeId: string;
  queue: { key: string; mediaId: string }[];
};

export function resolveActiveScopeBed(input: {
  section: PublicSection;
  part: SectionPart | null;
  onIntroPage: boolean;
}): ActiveScopeBed | null {
  if (input.onIntroPage) {
    return null;
  }
  const queue: { key: string; mediaId: string }[] = [];
  if (scopeHasContentBedAudio(input.section)) {
    queue.push(...contentBedQueue("section", input.section.id, scopeItems(input.section)));
  }
  if (input.part && scopeHasContentBedAudio(input.part)) {
    queue.push(...contentBedQueue("part", input.part.id, scopeItems(input.part)));
  }
  if (!queue.length) {
    return null;
  }
  return {
    scopeKey: "section",
    scopeId: input.section.id,
    queue,
  };
}

export function pageBedReady(
  page: { section: PublicSection; part: SectionPart | null; intro?: string },
  done: ReadonlySet<string>,
) {
  const bed = resolveActiveScopeBed({
    section: page.section,
    part: page.part,
    onIntroPage: Boolean(page.intro),
  });
  if (!bed) {
    return true;
  }
  return bed.queue.every((item) => done.has(item.key));
}

export function pageHasBedAudio(page: { section: PublicSection; part: SectionPart | null; intro?: string }) {
  return resolveActiveScopeBed({
    section: page.section,
    part: page.part,
    onIntroPage: Boolean(page.intro),
  }) != null;
}

export function gateKeysSharingMedia(
  gateQueue: readonly { key: string; mediaId: string }[],
  mediaId: string,
): string[] {
  return gateQueue.filter((item) => item.mediaId === mediaId).map((item) => item.key);
}

export function nextScopeBedTrack(
  bed: ActiveScopeBed | null,
  completed: ReadonlySet<string>,
): { key: string; mediaId: string } | null {
  if (!bed) {
    return null;
  }
  return bed.queue.find((item) => !completed.has(item.key)) ?? null;
}