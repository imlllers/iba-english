import { useQueryClient, type InfiniteData, type QueryKey } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

type PagedChunk = { page: number; size: number; total: number };

export function nextPageParam(lastPage: PagedChunk) {
  const loaded = (lastPage.page + 1) * lastPage.size;
  if (loaded >= lastPage.total) {
    return undefined;
  }
  return lastPage.page + 1;
}

function isInfiniteData(data: unknown): data is InfiniteData<unknown> {
  if (!data || typeof data !== "object") {
    return false;
  }
  return Array.isArray((data as InfiniteData<unknown>).pages)
    && Array.isArray((data as InfiniteData<unknown>).pageParams);
}

function keepFirstPage<T>(data: T): T {
  if (!isInfiniteData(data) || data.pages.length <= 1) {
    return data;
  }
  return {
    ...data,
    pages: data.pages.slice(0, 1),
    pageParams: data.pageParams.slice(0, 1),
  } as T;
}

export function useTrimInfiniteOnLeave(queryKey: QueryKey) {
  const queryClient = useQueryClient();
  const keyRef = useRef(queryKey);
  keyRef.current = queryKey;
  useEffect(() => {
    return () => {
      queryClient.setQueriesData({ queryKey: keyRef.current }, keepFirstPage);
    };
  }, [queryClient]);
}

type Options = {
  enabled: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
  rootMargin?: string;
};

export function useInfiniteScrollLoad({
  enabled,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  rootMargin = "0px 0px 800px 0px",
}: Options) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const hasNextRef = useRef(hasNextPage);
  const fetchingRef = useRef(isFetchingNextPage);
  const fetchRef = useRef(fetchNextPage);
  hasNextRef.current = hasNextPage;
  fetchingRef.current = isFetchingNextPage;
  fetchRef.current = fetchNextPage;

  useEffect(() => {
    if (!enabled || !hasNextPage || isFetchingNextPage) {
      return;
    }
    const el = sentinelRef.current;
    if (!el) {
      return;
    }
    let cancelled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (cancelled || !entries[0]?.isIntersecting) {
          return;
        }
        if (hasNextRef.current && !fetchingRef.current) {
          void fetchRef.current();
        }
      },
      { rootMargin },
    );
    const start = window.requestAnimationFrame(() => {
      if (!cancelled) {
        observer.observe(el);
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(start);
      observer.disconnect();
    };
  }, [enabled, hasNextPage, isFetchingNextPage, rootMargin]);
  return sentinelRef;
}
