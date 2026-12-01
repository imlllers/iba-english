import type { OrderingOptions } from "@/entities/question/types";

export type OrderingPresentation = "list" | "slots";

export function orderingPresentation(options: OrderingOptions | undefined): OrderingPresentation {
  if (options?.presentation === "slots" || options?.presentation === "list") {
    return options.presentation;
  }
  const distractors = options?.distractors ?? [];
  const hasDistractors = distractors.some((item) => item.text?.trim() || item.id);
  const hasFrame = Boolean(options?.prefix?.trim() || options?.suffix?.trim());
  return hasDistractors || hasFrame ? "slots" : "list";
}

export function isOrderingSlotsMode(options: OrderingOptions | undefined): boolean {
  return orderingPresentation(options) === "slots";
}

export function isOrderingWords(options: OrderingOptions | undefined): boolean {
  return (options?.joiner ?? " ") === " ";
}

export function shuffleStable<T>(list: T[], seed: string): T[] {
  if (list.length < 2) {
    return [...list];
  }
  const next = [...list];
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(31, hash) + seed.charCodeAt(index) | 0;
  }
  for (let index = next.length - 1; index > 0; index -= 1) {
    hash = Math.imul(hash, 1664525) + 1013904223 | 0;
    const swap = (hash >>> 0) % (index + 1);
    const current = next[index] as T;
    next[index] = next[swap] as T;
    next[swap] = current;
  }
  return next;
}

function sameIds<T extends { id: string }>(left: T[], rightIds: string[]) {
  return left.length === rightIds.length && left.every((item, index) => item.id === rightIds[index]);
}

function uniqueForbidden(listLength: number, forbiddenIds: string[][]) {
  const unique: string[][] = [];
  for (const ids of forbiddenIds) {
    if (ids.length !== listLength) {
      continue;
    }
    if (!unique.some((existing) => existing.every((id, index) => id === ids[index]))) {
      unique.push(ids);
    }
  }
  return unique;
}

export function derangeById<T extends { id: string }>(
  list: T[],
  seed: string,
  forbiddenIds: string[][] = [list.map((item) => item.id)],
): T[] {
  if (list.length < 2) {
    return [...list];
  }
  const blockedOrders = uniqueForbidden(list.length, forbiddenIds);
  const blocked = (next: T[]) => blockedOrders.some((ids) => sameIds(next, ids));
  let next = shuffleStable(list, seed);
  if (!blocked(next)) {
    return next;
  }
  for (let rotated = 0; rotated < list.length; rotated += 1) {
    next = [...next.slice(1), next[0] as T];
    if (!blocked(next)) {
      return next;
    }
  }
  for (let extra = 1; extra <= 48; extra += 1) {
    next = shuffleStable(list, `${seed}:${extra}`);
    if (!blocked(next)) {
      return next;
    }
  }
  if (next.length >= 2) {
    const swapped = [...next];
    const first = swapped[0] as T;
    swapped[0] = swapped[1] as T;
    swapped[1] = first;
    return swapped;
  }
  return next;
}

function extrasAllAtEnd<T extends { id: string }>(list: T[], extraIds: Set<string>, extraCount: number) {
  if (extraCount === 0 || list.length <= extraCount) {
    return false;
  }
  return list.slice(-extraCount).every((item) => extraIds.has(item.id));
}

export function mixOrderingBank<T extends { id: string }>(
  items: T[],
  distractors: T[],
  seed: string,
): T[] {
  if (distractors.length === 0) {
    return items;
  }
  const grouped = [...items, ...distractors];
  if (grouped.length < 2) {
    return grouped;
  }
  const extraIds = new Set(distractors.map((item) => item.id));
  const groupedIds = grouped.map((item) => item.id);
  let next = derangeById(grouped, seed, [groupedIds]);
  if (!extrasAllAtEnd(next, extraIds, distractors.length)) {
    return next;
  }
  for (let extra = 1; extra <= 48; extra += 1) {
    next = derangeById(grouped, `${seed}:${extra}`, [groupedIds]);
    if (!extrasAllAtEnd(next, extraIds, distractors.length)) {
      return next;
    }
  }
  const last = next.length - 1;
  const firstKey = next.findIndex((item) => !extraIds.has(item.id));
  if (firstKey >= 0 && extraIds.has(next[last]?.id ?? "")) {
    const swapped = [...next];
    const keep = swapped[firstKey] as T;
    swapped[firstKey] = swapped[last] as T;
    swapped[last] = keep;
    return swapped;
  }
  return next;
}
