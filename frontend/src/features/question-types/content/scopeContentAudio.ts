import type { ContentItem } from "@/entities/question/types";
import type { SectionPart } from "@/entities/test/types";
import { scopeItems } from "./contentItems";

export type ScopeWithInstructionAudio = {
  instructionAudioId?: string | null;
  items?: ContentItem[];
};

export function itemsHaveFeedAudio(items: ContentItem[]): boolean {
  return items.some((item) => item.kind === "audio" && Boolean(item.mediaId));
}

export function scopeHasInstructionAudio(scope: ScopeWithInstructionAudio | null | undefined): boolean {
  return Boolean(scope?.instructionAudioId?.trim());
}

export function scopeHasContentBedAudio(scope: ScopeWithInstructionAudio | null | undefined): boolean {
  if (!scope) {
    return false;
  }
  return itemsHaveFeedAudio(scopeItems(scope));
}

export function sectionBlocksPartContentAudio(sectionItems: ContentItem[]): boolean {
  return itemsHaveFeedAudio(sectionItems);
}

export function siblingPartsHaveContentAudio(parts: SectionPart[], currentPartId: string): boolean {
  return parts.some((part) => part.id !== currentPartId && scopeHasContentBedAudio(part));
}

export function anyPartHasContentBedAudio(parts: SectionPart[]): boolean {
  return parts.some((part) => scopeHasContentBedAudio(part));
}

export type BedAudioItem = { key: string; mediaId: string };

export function contentBedQueue(scopeKey: "section" | "part", scopeId: string, items: ContentItem[]): BedAudioItem[] {
  return items
    .filter((item) => item.kind === "audio" && item.mediaId)
    .map((item) => ({
      key: `bed:${scopeKey}:${scopeId}:${item.id}`,
      mediaId: item.mediaId!,
    }));
}