import { useCallback, useRef } from "react";
import { useRpc } from "@getpaseo/plugin/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { z } from "zod";

import { withItemState } from "../../shared/project-patch";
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

/**
 * Marks a pull request merged in every project the client has cached, the one
 * place that knows the query key. A merge is done on the board (Projects does
 * not offer one), so a project's row would otherwise keep its open glyph until
 * Refresh or the cache aged out.
 */
export function useMarkProjectItemMerged(): (contentId: string) => void {
  const queryClient = useQueryClient();
  return useCallback(
    (contentId: string) => {
      queryClient.setQueriesData<z.output<typeof loadProject.output>>({ queryKey: ["project"] }, (current) =>
        current === undefined ? current : withItemState(current, contentId, "merged"),
      );
    },
    [queryClient],
  );
}
