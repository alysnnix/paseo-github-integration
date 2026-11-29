import { useCallback, useRef } from "react";
import { useRpc } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";

import { loadProject } from "../../shared/projects";
import { STALE_AFTER_MS } from "../board/constants";

/**
 * One project's fetch, cached by `@tanstack/react-query` the way the board is:
 * leaving a project and coming back within `STALE_AFTER_MS` renders the last
 * answer at once instead of paging through every item again. `refresh` is the
 * Refresh button: it refetches and tells the daemon to skip its own cache too,
 * which `refetch()` alone would not.
 */
export function useProjectQuery(owner: string, number: number) {
  const fetchProject = useRpc(loadProject);
  const forceNextFetch = useRef(false);

  const query = useQuery({
    queryKey: ["project", owner, number] as const,
    queryFn: () => {
      const force = forceNextFetch.current;
      forceNextFetch.current = false;
      return fetchProject({ owner, number, force });
    },
    staleTime: STALE_AFTER_MS,
  });

  const { refetch } = query;
  const refresh = useCallback(() => {
    forceNextFetch.current = true;
    return refetch();
  }, [refetch]);

  return {
    project: query.data ?? null,
    loading: query.isPending,
    refreshing: query.isFetching && !query.isPending,
    error: query.error === null ? null : query.error instanceof Error ? query.error.message : String(query.error),
    refresh,
  };
}
