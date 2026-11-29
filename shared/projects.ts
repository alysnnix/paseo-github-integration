import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

/**
 * An item on a project board. A draft has no repository, number or url: it is
 * a note that lives only in the project until someone converts it, so those
 * fields are nullable rather than faked.
 */
export const ProjectItemSchema = z.object({
  /** The issue's, pull request's or draft's own node id. */
  id: z.string(),
  /**
   * The project-item id (`PVTI_…`). A view's filter answers with these, not
   * with the content's id, so this is what ties an item to a view.
   */
  itemId: z.string(),
  kind: z.enum(["issue", "pull-request", "draft"]),
  title: z.string(),
  url: z.string().nullable(),
  repository: z.string().nullable(),
  number: z.number().int().nullable(),
  state: z.enum(["open", "draft", "closed", "merged"]).nullable(),
  author: z.string().nullable(),
  labels: z.array(z.string()),
  updatedAt: z.string(),
});

export type ProjectItem = z.output<typeof ProjectItemSchema>;

/**
 * One saved view of a project, as GitHub stores it. `layout` is a plain
 * string so a layout GitHub adds later still parses; the plugin knows
 * `BOARD_LAYOUT`, `TABLE_LAYOUT` and `ROADMAP_LAYOUT` and shows anything else
 * as a list with a note.
 */
export const ProjectViewSchema = z.object({
  id: z.string(),
  number: z.number().int(),
  name: z.string(),
  layout: z.string(),
  /** The view's filter text as GitHub holds it; empty when the view has none. */
  filter: z.string(),
  /**
   * The project-item ids that pass the filter, computed by GitHub itself.
   * `null` means "every item": the view has no filter, or its filter could
   * not be applied (see `filterError`). A filter we could not apply shows
   * more, never less.
   */
  itemIds: z.array(z.string()).nullable(),
  filterError: z.string().nullable(),
  /** More items matched than the plugin fetched; `itemIds` is the first part of them. */
  matchesTruncated: z.boolean(),
});

export type ProjectView = z.output<typeof ProjectViewSchema>;

/**
 * One project's items grouped the way the project groups them: by its Status
 * single-select field, in the order the field declares its options, with
 * whatever has no status last, plus the project's saved views. That is the
 * board GitHub renders, so the plugin renders the same rather than inventing
 * an order.
 */
export const loadProject = defineRpc({
  name: "board.project",
  input: z.object({
    owner: z.string().min(1),
    number: z.number().int(),
    force: z.boolean().default(false),
  }),
  output: z.object({
    title: z.string(),
    url: z.string(),
    /** Every item the project holds, fetched or not; `columns` carries only what was fetched. */
    totalCount: z.number().int().min(0).default(0),
    /** True when the project holds more than `columns` does: the item cap, or a page that failed. */
    truncated: z.boolean().default(false),
    columns: z.array(
      z.object({
        /** The Status option, or an empty string for the no-status group. */
        name: z.string(),
        items: z.array(ProjectItemSchema),
      }),
    ),
    views: z.array(ProjectViewSchema).default([]),
    /** Why the views could not be read at all; the items still load. */
    viewsError: z.string().nullable().default(null),
  }),
});
