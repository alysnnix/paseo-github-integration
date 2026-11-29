import { useEffect, useState } from "react";

import { moveView, orderViews, reorder } from "../lib/tab-order";

/**
 * The view tabs in the user's order, and the ways to change it: one place
 * left or right (the menu and the screen-reader actions), to a position (the
 * drag), or back to GitHub's order. `onChange` receives the whole new order as
 * view ids; an empty one means "GitHub's". Nothing here writes to GitHub: the
 * order is the plugin's own, kept per project (see `use-project-memory.ts`).
 *
 * A change shows at once. The saved order only arrives after the settings round trip, and showing
 * only that would snap a dropped tab back to where it was and then jump; the new order is held as
 * `pending` until the saved one changes (the save landed), so a drop that is slow, or refused, still
 * shows what the user chose.
 */
export function useTabOrder<T extends { id: string }>(
  views: readonly T[],
  saved: readonly string[],
  onChange: (order: string[]) => void,
): {
  ordered: T[];
  move: (id: string, delta: -1 | 1) => void;
  place: (id: string, to: number) => void;
  reset: () => void;
  custom: boolean;
} {
  const [pending, setPending] = useState<readonly string[] | null>(null);
  useEffect(() => setPending(null), [saved]);
  const current = pending ?? saved;
  const ordered = orderViews(views, current);
  const ids = ordered.map((view) => view.id);

  const commit = (order: string[]) => {
    setPending(order);
    onChange(order);
  };
  return {
    ordered,
    move: (id, delta) => commit(moveView(ids, id, delta)),
    place: (id, to) => {
      const next = reorder(ids, id, to);
      // A drop where it started is not a change, and not worth a save.
      if (next.join("\0") !== ids.join("\0")) commit(next);
    },
    reset: () => commit([]),
    custom: current.length > 0,
  };
}
