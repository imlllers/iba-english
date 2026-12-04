import type { Page } from "@/shared/api/types";

const PAGE_CHUNK = 100;

export async function fetchAllPages<T>(
  load: (page: number, size: number) => Promise<Page<T>>,
  chunkSize = PAGE_CHUNK,
): Promise<T[]> {
  const first = await load(0, chunkSize);
  const items = [...first.items];
  let page = 1;
  while (items.length < first.total) {
    const next = await load(page, chunkSize);
    if (next.items.length === 0) {
      break;
    }
    items.push(...next.items);
    page += 1;
  }
  return items;
}