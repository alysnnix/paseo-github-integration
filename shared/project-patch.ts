import type { ProjectItem } from "./projects";

/** The item states a project answer carries (a merged pull request is the one this patches in). */
type ItemState = NonNullable<ProjectItem["state"]>;

/**
 * The project answer with one item's state replaced, matched by the content's
 * own node id (the same id the board and the detail panel use, not the
 * project-item id). Both the server's cached answer and the client's query
 * data have this shape, which is why it is shared: a merge done on the board
 * has to reach both, or the next refetch would read the stale one back.
 * Returns the answer itself, untouched, when no item matches, which is how
 * `Cache.patchAll` knows to skip rewriting the file and how a query avoids a
 * re-render for nothing.
 */
export function withItemState<T extends { items: readonly { id: string; state: ItemState | null }[] }>(
  answer: T,
  contentId: string,
  state: ItemState,
): T {
  if (!answer.items.some((item) => item.id === contentId && item.state !== state)) return answer;
  const items = answer.items.map((item) => (item.id === contentId ? { ...item, state } : item));
  // Same keys, same item shape: only one state changed, which the generic bound cannot express.
  return { ...answer, items } as T;
}
