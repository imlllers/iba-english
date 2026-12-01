const RUNNER_SURFACE = "[data-runner-layout], [data-take-intro]";
const TABLE_WRAP = ":scope > .iba-prompt-table-wrap";
const SYNCED_CLASS = "iba-prompt--synced-tables";

export function syncedPromptTableWidth(naturalWidths: number[], containerWidth: number): number | null {
  if (naturalWidths.length < 2) {
    return null;
  }
  const finite = naturalWidths.filter((w) => w > 0);
  if (finite.length < 2) {
    return null;
  }
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  let mid = (min + max) / 2;
  if (containerWidth > 0) {
    mid = Math.min(mid, containerWidth);
  }
  return Math.round(mid);
}

function tableInWrap(wrap: HTMLElement): HTMLTableElement | null {
  const table = wrap.querySelector(".iba-prompt-table");
  return table instanceof HTMLTableElement ? table : null;
}

function directTableWraps(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll(TABLE_WRAP)].filter((node): node is HTMLElement => node instanceof HTMLElement);
}

function clearWrapStyles(wraps: HTMLElement[]) {
  for (const wrap of wraps) {
    wrap.style.width = "";
    const table = tableInWrap(wrap);
    if (table) {
      table.style.width = "";
    }
  }
}

function measureNaturalWidths(wraps: HTMLElement[]): number[] {
  clearWrapStyles(wraps);
  return wraps.map((wrap) => {
    const table = tableInWrap(wrap);
    if (!table) {
      return 0;
    }
    return Math.ceil(table.getBoundingClientRect().width);
  });
}

function applySyncedWidth(root: HTMLElement, wraps: HTMLElement[], widthPx: number) {
  const width = `${widthPx}px`;
  for (const wrap of wraps) {
    wrap.style.width = width;
    wrap.style.maxWidth = "100%";
    const table = tableInWrap(wrap);
    if (table) {
      table.style.width = "100%";
    }
  }
  root.classList.add(SYNCED_CLASS);
}

export function clearSyncedPromptTables(root: HTMLElement) {
  const wraps = directTableWraps(root);
  clearWrapStyles(wraps);
  root.classList.remove(SYNCED_CLASS);
}

export function syncPromptTableWidths(root: HTMLElement) {
  if (!root.closest(RUNNER_SURFACE)) {
    clearSyncedPromptTables(root);
    return;
  }

  const wraps = directTableWraps(root);
  if (wraps.length < 2) {
    clearSyncedPromptTables(root);
    return;
  }

  const natural = measureNaturalWidths(wraps);
  const target = syncedPromptTableWidth(natural, root.clientWidth);
  if (target == null) {
    clearSyncedPromptTables(root);
    return;
  }

  applySyncedWidth(root, wraps, target);
}