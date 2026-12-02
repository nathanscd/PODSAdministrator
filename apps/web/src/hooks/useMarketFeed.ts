import { useCallback, useEffect, useRef, useState } from "react";
import type { NewsItem, TenderItem } from "./useETLResearch";
import { ETL_API_URL } from "../utils/etlApi";

export interface FeedFilters {
  query: string;
  source: string;
  category: string;
  sort: "relevance" | "recent";
  state: string;
  minRelevance: number;
}

export const DEFAULT_FEED_FILTERS: FeedFilters = {
  query: "medidor inteligente AMI AMR medição elétrica",
  source: "",
  category: "",
  sort: "relevance",
  state: "",
  minRelevance: 0,
};

const PAGE_SIZE = 6;
const INITIAL_WINDOW = 3;

interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

const EMPTY_PAGINATION: Pagination = {
  page: 1,
  pageSize: PAGE_SIZE,
  total: 0,
  totalPages: 1,
  hasMore: false,
};

function buildUrl(path: string, params: Record<string, string | number>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value !== 0) search.set(key, String(value));
  });
  search.set("pageSize", String(PAGE_SIZE));
  return `${ETL_API_URL}${path}?${search.toString()}`;
}

interface PagedList<T> {
  items: T[];
  page: number;
  pagination: Pagination;
  loading: boolean;
  error: string;
  setPage: (page: number) => void;
}

function usePagedList<T>({
  path,
  filterKey,
  buildParams,
  parseItems,
  errorMessage,
}: {
  path: string;
  filterKey: string;
  buildParams: (page: number) => Record<string, string | number>;
  parseItems: (data: Record<string, unknown>) => T[];
  errorMessage: string;
}): PagedList<T> {
  const [pages, setPages] = useState<Record<number, T[]>>({});
  const [pagination, setPagination] = useState<Pagination>(EMPTY_PAGINATION);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const cacheRef = useRef<Record<number, T[]>>({});
  const paginationRef = useRef<Pagination>(EMPTY_PAGINATION);
  const inFlightRef = useRef<Set<number>>(new Set());
  const buildParamsRef = useRef(buildParams);
  const parseItemsRef = useRef(parseItems);
  buildParamsRef.current = buildParams;
  parseItemsRef.current = parseItems;

  const page = pageState.key === filterKey ? pageState.page : 1;

  useEffect(() => {
    cacheRef.current = {};
    inFlightRef.current.clear();
    paginationRef.current = EMPTY_PAGINATION;
    setPages({});
    setPagination(EMPTY_PAGINATION);
    setError("");
    setPageState({ key: filterKey, page: 1 });
  }, [filterKey]);

  useEffect(() => {
    const controller = new AbortController();
    const current = page;
    const cached = Boolean(cacheRef.current[current]);
    if (!cached) setLoading(true);
    setError("");

    const totalPages = paginationRef.current.totalPages;
    const lastPage = totalPages > 1
      ? Math.min(totalPages, current + INITIAL_WINDOW - 1)
      : current + INITIAL_WINDOW - 1;
    const targets: number[] = [];
    for (let target = current; target <= lastPage; target += 1) targets.push(target);

    Promise.all(targets.map(async (target) => {
      if (cacheRef.current[target] || inFlightRef.current.has(target)) return;
      inFlightRef.current.add(target);
      try {
        const response = await fetch(buildUrl(path, buildParamsRef.current(target)), {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json() as Record<string, unknown>;

        cacheRef.current[target] = parseItemsRef.current(data);
        if (data.pagination) {
          const nextPagination = data.pagination as Pagination;
          paginationRef.current = nextPagination;
          setPagination(nextPagination);
          if (target === current && current > nextPagination.totalPages) {
            setPageState({
              key: filterKey,
              page: Math.max(1, nextPagination.totalPages),
            });
          }
        }
        setPages((previous) => ({ ...previous, [target]: cacheRef.current[target] }));
      } catch (loadError) {
        if (controller.signal.aborted || (loadError as Error).name === "AbortError") return;
        if (target === current) setError(errorMessage);
      } finally {
        inFlightRef.current.delete(target);
      }
    })).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [errorMessage, filterKey, page, path]);

  const setPage = useCallback((target: number) => {
    const maxPage = paginationRef.current.totalPages || target;
    setPageState({
      key: filterKey,
      page: Math.max(1, Math.min(target, maxPage)),
    });
  }, [filterKey]);

  return {
    items: pages[page] ?? [],
    page,
    pagination,
    loading,
    error,
    setPage,
  };
}

export const useMarketFeed = () => {
  const [filters, setFilters] = useState<FeedFilters>(DEFAULT_FEED_FILTERS);
  const [refreshKey, setRefreshKey] = useState(0);

  const newsKey = [
    filters.query,
    filters.source,
    filters.category,
    filters.sort,
    filters.minRelevance,
    refreshKey,
  ].join("|");

  const tenderKey = [
    filters.query,
    filters.state,
    filters.minRelevance,
    filters.sort,
    refreshKey,
  ].join("|");

  const newsFeed = usePagedList<NewsItem>({
    path: "/api/news",
    filterKey: newsKey,
    errorMessage: "Não foi possível carregar as notícias agora.",
    buildParams: (page) => ({
      q: filters.query,
      source: filters.source,
      category: filters.category,
      sort: filters.sort,
      minRelevance: filters.minRelevance,
      page,
    }),
    parseItems: (data) => Array.isArray(data.items) ? data.items as NewsItem[] : [],
  });

  const tenderFeed = usePagedList<TenderItem>({
    path: "/api/tenders",
    filterKey: tenderKey,
    errorMessage: "Não foi possível carregar as licitações agora.",
    buildParams: (page) => ({
      q: filters.query,
      state: filters.state,
      sort: filters.sort,
      minRelevance: filters.minRelevance,
      page,
    }),
    parseItems: (data) => Array.isArray(data.items) ? data.items as TenderItem[] : [],
  });

  const updateFilter = useCallback(<K extends keyof FeedFilters>(key: K, value: FeedFilters[K]) => {
    setFilters((current) => ({ ...current, [key]: value }));
  }, []);

  const resetFilters = useCallback(() => setFilters(DEFAULT_FEED_FILTERS), []);
  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  return {
    filters,
    updateFilter,
    resetFilters,
    news: newsFeed.items,
    tenders: tenderFeed.items,
    newsLoading: newsFeed.loading,
    tendersLoading: tenderFeed.loading,
    newsPagination: newsFeed.pagination,
    tendersPagination: tenderFeed.pagination,
    newsPage: newsFeed.page,
    tendersPage: tenderFeed.page,
    setNewsPage: newsFeed.setPage,
    setTendersPage: tenderFeed.setPage,
    error: newsFeed.error || tenderFeed.error,
    refresh,
  };
};
