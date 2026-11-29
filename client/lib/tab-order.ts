/** The minimum a tab order needs to know about a view. */
interface Ordered {
  id: string;
}

/**
 * The views in the user's saved order. Saved ids that still exist come first,
 * in the order saved; any view the saved order has not seen (one added on
 * GitHub since) follows in GitHub's own order, and a saved id for a view that
 * was deleted is simply skipped. An empty saved order is GitHub's order.
 */
export function orderViews<T extends Ordered>(views: readonly T[], saved: readonly string[]): T[] {
  const byId = new Map(views.map((view) => [view.id, view]));
  const ordered: T[] = [];
  const seen = new Set<string>();
  for (const id of saved) {
    const view = byId.get(id);
    if (view !== undefined && !seen.has(id)) {
      ordered.push(view);
      seen.add(id);
    }
  }
  for (const view of views) if (!seen.has(view.id)) ordered.push(view);
  return ordered;
}

/** `ids` with `id` moved one place (`-1` left, `+1` right); past either edge, or an unknown id, changes nothing. */
export function moveView(ids: readonly string[], id: string, delta: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= ids.length) return [...ids];
  return reorder(ids, id, to);
}

/** `ids` with `id` taken out and put back at position `to` among the rest. */
export function reorder(ids: readonly string[], id: string, to: number): string[] {
  const rest = ids.filter((each) => each !== id);
  if (rest.length === ids.length) return [...ids];
  rest.splice(Math.max(0, Math.min(to, rest.length)), 0, id);
  return rest;
}

/**
 * Where a dragged tab lands: the number of the other tabs whose centre is
 * left of the dragged tab's centre. `centres` are those other tabs' centres,
 * in order, with the dragged one left out.
 */
export function dropIndex(centres: readonly number[], draggedCentre: number): number {
  let index = 0;
  for (const centre of centres) if (centre < draggedCentre) index += 1;
  return index;
}

/**
 * How far each *other* tab slides sideways to open a gap while one is dragged,
 * so the order is visible before the drop. `to` is where the dragged tab would
 * land among the others (`dropIndex`), `slot` the room it needs (its width plus
 * the gap between tabs). A tab that is now on the other side of the dragged
 * one moves a slot towards where the dragged tab was: left if it was to the
 * right, right if it was to the left.
 */
export function liveShifts(
  ids: readonly string[],
  draggedId: string,
  to: number,
  slot: number,
): Map<string, number> {
  const shifts = new Map<string, number>();
  const from = ids.indexOf(draggedId);
  if (from === -1) return shifts;
  ids.forEach((id, index) => {
    if (id === draggedId) return;
    // Its place among the others, with the dragged tab taken out.
    const among = index > from ? index - 1 : index;
    if (index > from && among < to) shifts.set(id, -slot);
    else if (index < from && among >= to) shifts.set(id, slot);
    else shifts.set(id, 0);
  });
  return shifts;
}
