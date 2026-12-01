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
  if (scopeHasContentBedAudio(input.section)) {
    return {
      scopeKey: "section",
      scopeId: input.section.id,
      queue: contentBedQueue("section", input.section.id, scopeItems(input.section)),
    };
  }
  if (input.part && scopeHasContentBedAudio(input.part)) {
    return {
      scopeKey: "part",
      scopeId: input.part.id,
      queue: contentBedQueue("part", input.part.id, scopeItems(input.part)),
    };
  }
  return null;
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