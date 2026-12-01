import { type RefObject, useLayoutEffect } from "react";
import type { Doc } from "@/entities/question/types";
import { clearSyncedPromptTables, syncPromptTableWidths } from "./syncPromptTableWidths";

export function useSyncPromptTableWidths(rootRef: RefObject<HTMLElement | null>, doc: Doc) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return undefined;
    }

    const run = () => {
      syncPromptTableWidths(root);
    };

    run();

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => run()) : null;
    observer?.observe(root);

    return () => {
      observer?.disconnect();
      clearSyncedPromptTables(root);
    };
  }, [doc]);
}