import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

import { DEFAULT_PROJECT_ITEM_CAP, PROJECT_ITEMS_CEILING } from "./project-limits";

/** A project field: what GitHub calls it, what kind it is, and a single select's options in order. */
export const ProjectFieldSchema = z.object({
  id: z.string(),
  name: z.string(),
  /**
   * GitHub's `dataType` (`TITLE`, `MILESTONE`, `SINGLE_SELECT`, …) as a plain
   * string, so a type GitHub adds later still parses. Everything the plugin
   * does with a field keys on this, never on `name`: a field is whatever the
   * project's owner called it.
   */
  dataType: z.string(),
  options: z.array(z.object({ id: z.string(), name: z.string(), color: z.string() })).default([]),
});

export type ProjectField = z.output<typeof ProjectFieldSchema>;

/** A field value that lives on the project item rather than on the issue or pull request. */
export const ProjectCustomValueSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("single-select"), optionId: z.string(), name: z.string() }),
  z.object({
    kind: z.literal("iteration"),
    iterationId: z.string(),
    title: z.string(),
    startDate: z.string(),
  }),
  z.object({ kind: z.literal("number"), number: z.number() }),
  z.object({ kind: z.literal("date"), date: z.string() }),
  z.object({ kind: z.literal("text"), text: z.string() }),
]);

export type ProjectCustomValue = z.output<typeof ProjectCustomValueSchema>;

const ParentIssueSchema = z.object({
  id: z.string(),
  number: z.number().int(),
  title: z.string(),
  url: z.string(),
  repository: z.string(),
});

/**
 * An item on a project board. A draft has no repository, number or url: it is
 * a note that lives only in the project until someone converts it, so those
 * fields are nullable rather than faked. The built-in fields (milestone,
 * labels, parent, …) are properties here; a project's own fields are in
 * `values`, keyed by field id.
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
  labels: z.array(z.object({ name: z.string(), color: z.string() })),
  assignees: z.array(z.string()).default([]),
  reviewers: z.array(z.string()).default([]),
  milestone: z
    .object({ id: z.string(), title: z.string(), dueOn: z.string().nullable() })
    .nullable()
    .default(null),
  parent: ParentIssueSchema.nullable().default(null),
  subIssues: z
    .object({ total: z.number().int(), completed: z.number().int() })
    .nullable()
    .default(null),
  linkedPullRequests: z.number().int().default(0),
  /** Comments on the issue or pull request; the detail panel says "Load N comments" from it. */
  commentsCount: z.number().int().default(0),
  createdAt: z.string().default(""),
  updatedAt: z.string(),
  closedAt: z.string().nullable().default(null),
  values: z.record(z.string(), ProjectCustomValueSchema).default({}),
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
  /** Field ids the view groups rows by, in order (a table's, or a board's swimlanes). */
  groupByFieldIds: z.array(z.string()).default([]),
  /** Field ids a board view makes its columns from. */
  columnFieldIds: z.array(z.string()).default([]),
  /** The view's sort, in order. */
  sortBy: z
    .array(z.object({ fieldId: z.string(), direction: z.enum(["ASC", "DESC"]) }))
    .default([]),
  /** The fields the view shows on each row, in order. */
  visibleFieldIds: z.array(z.string()).default([]),
});

export type ProjectView = z.output<typeof ProjectViewSchema>;

/**
 * One project: its fields, its saved views and its items in the project's own
 * order. Grouping and sorting happen on the client, per view, so switching
 * tabs never asks GitHub again.
 */
export const loadProject = defineRpc({
  name: "board.project",
  input: z.object({
    owner: z.string().min(1),
    number: z.number().int(),
    force: z.boolean().default(false),
    /**
     * The most items to fetch. The default is the usual cap; "Load more" asks for
     * more, up to the ceiling. A different cap is a different request, so the
     * daemon keys its cache on it.
     */
    cap: z.number().int().min(DEFAULT_PROJECT_ITEM_CAP).max(PROJECT_ITEMS_CEILING).default(DEFAULT_PROJECT_ITEM_CAP),
  }),
  output: z.object({
    title: z.string(),
    url: z.string(),
    /** Every item the project holds, fetched or not; `items` carries only what was fetched. */
    totalCount: z.number().int().min(0).default(0),
    /** True when the project holds more than `items` does: the item cap, or a page that failed. */
    truncated: z.boolean().default(false),
    /** Every fetched item, in the project's own order; views group and sort them. */
    items: z.array(ProjectItemSchema),
    fields: z.array(ProjectFieldSchema).default([]),
    views: z.array(ProjectViewSchema).default([]),
    /** Why the views could not be read at all; the items still load. */
    viewsError: z.string().nullable().default(null),
  }),
});
