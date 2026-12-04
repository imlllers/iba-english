import { Center, Loader } from "@mantine/core";
import type { RefObject } from "react";

export function InfiniteScrollFooter({
  sentinelRef,
  hasNextPage,
  loading,
}: {
  sentinelRef: RefObject<HTMLDivElement | null>;
  hasNextPage: boolean;
  loading: boolean;
}) {
  if (!hasNextPage && !loading) {
    return null;
  }
  return (
    <Center ref={sentinelRef} h={48} role="status" aria-live="polite" aria-label={loading ? "Загрузка" : undefined}>
      <Loader color="iba" size="sm" style={{ visibility: loading ? "visible" : "hidden" }} />
    </Center>
  );
}
