import type { ProjectItem, ProjectView } from "../../shared/projects";

/** One Status column of a project's items, as `board.project` answers with it. */
export interface ProjectColumn {
  name: string;
  items: readonly ProjectItem[];
}

/**
 * The view to show: the one the user picked, else the first, as GitHub opens
 * a project. `null` only when the project has no views at all. A picked id
 * that no longer exists (a view deleted between two refreshes) falls back the
 * same way rather than showing nothing.
 */
export function selectView(
  views: readonly ProjectView[],
  selectedId: string | null,
): ProjectView | null {
  return views.find((view) => view.id === selectedId) ?? views[0] ?? null;
}

/**
 * The columns restricted to what the view's filter let through, in the
 * columns' own order, with any column the filter emptied dropped. A view with
 * no `itemIds` (no filter, or one that could not run) passes everything:
 * showing more is the safe way to be wrong.
 */
export function columnsInView(
  columns: readonly ProjectColumn[],
  view: ProjectView | null,
): ProjectColumn[] {
  if (view === null || view.itemIds === null) return [...columns];
  const wanted = new Set(view.itemIds);
  return columns
    .map((column) => ({ name: column.name, items: column.items.filter((item) => wanted.has(item.itemId)) }))
    .filter((column) => column.items.length > 0);
}

/**
 * How many loaded items the view shows. Ids the filter returned for items
 * that were never fetched (a redacted item, one past the cap) do not count,
 * so the tab's number is what the list will actually hold.
 */
export function viewItemCount(columns: readonly ProjectColumn[], view: ProjectView | null): number {
  return columnsInView(columns, view).reduce((sum, column) => sum + column.items.length, 0);
}

/** The view's own page on GitHub: the project's URL plus `/views/<number>`. */
export function viewUrl(projectUrl: string, viewNumber: number): string {
  return `${projectUrl.replace(/\/+$/, "")}/views/${viewNumber}`;
}

/**
 * Why this view is not drawn as GitHub draws it, or `null` when it is. A
 * board and a table both render as the grouped list (grouping and sorting are
 * not reproduced yet); a roadmap or a layout GitHub adds later cannot be.
 */
export function layoutNote(layout: string): string | null {
  if (layout === "BOARD_LAYOUT" || layout === "TABLE_LAYOUT") return null;
  return layout === "ROADMAP_LAYOUT"
    ? "Roadmap views are shown here as a list."
    : "This kind of view is shown here as a list.";
}
