import type { ProjectCustomValue, ProjectItem } from "../../shared/projects";
import { nodesOf } from "../github/graphql";

/** The project node as the page query answers it: header fields and one page of items. */
export interface GhProjectV2Node {
  title?: unknown;
  url?: unknown;
  items?: {
    totalCount?: unknown;
    pageInfo?: { hasNextPage?: unknown; endCursor?: unknown };
    nodes?: unknown;
  };
}

type Node = Record<string, unknown>;

/** A GraphQL object, or null; every field read from it is narrowed by `typeof` where it is used. */
export function asNode(value: unknown): Node | null {
  return typeof value === "object" && value !== null ? (value as Node) : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** The values of `field` over a connection's nodes, skipping any that are not strings. */
function stringsOf(connection: unknown, field: string): string[] {
  const out: string[] = [];
  for (const raw of nodesOf(connection)) {
    const value = text(asNode(raw)?.[field]);
    if (value !== null) out.push(value);
  }
  return out;
}

function labelsOf(connection: unknown): ProjectItem["labels"] {
  const out: ProjectItem["labels"] = [];
  for (const raw of nodesOf(connection)) {
    const label = asNode(raw);
    const name = text(label?.name);
    if (name !== null) out.push({ name, color: text(label?.color) ?? "" });
  }
  return out;
}

/** A review request names a user (`login`) or a team (`name`); either is a reviewer. */
function reviewersOf(connection: unknown): string[] {
  const out: string[] = [];
  for (const raw of nodesOf(connection)) {
    const reviewer = asNode(asNode(raw)?.requestedReviewer);
    const name = text(reviewer?.login) ?? text(reviewer?.name);
    if (name !== null) out.push(name);
  }
  return out;
}

function milestoneOf(value: unknown): ProjectItem["milestone"] {
  const node = asNode(value);
  const id = text(node?.id);
  if (node === null || id === null) return null;
  return { id, title: text(node.title) ?? "", dueOn: text(node.dueOn) };
}

function parentOf(value: unknown): ProjectItem["parent"] {
  const node = asNode(value);
  const id = text(node?.id);
  if (node === null || id === null || typeof node.number !== "number") return null;
  return {
    id,
    number: node.number,
    title: text(node.title) ?? "",
    url: text(node.url) ?? "",
    repository: text(asNode(node.repository)?.nameWithOwner) ?? "",
  };
}

/** Sub-issue progress; an issue with no sub-issues has none, not 0 of 0. */
function subIssuesOf(value: unknown): ProjectItem["subIssues"] {
  const node = asNode(value);
  if (typeof node?.total !== "number" || typeof node.completed !== "number") return null;
  return node.total > 0 ? { total: node.total, completed: node.completed } : null;
}

/** Pull requests carry `isDraft`; a draft note has no open/closed state at all. */
function stateOf(kind: ProjectItem["kind"], node: Node): ProjectItem["state"] {
  if (kind === "draft") return null;
  if (kind === "pull-request" && node.isDraft === true) return "draft";
  if (node.state === "OPEN") return "open";
  if (node.state === "MERGED") return "merged";
  if (node.state === "CLOSED") return "closed";
  return null;
}

function kindOf(typename: unknown): ProjectItem["kind"] | null {
  if (typename === "Issue") return "issue";
  if (typename === "PullRequest") return "pull-request";
  if (typename === "DraftIssue") return "draft";
  return null;
}

function customValueOf(node: Node): ProjectCustomValue | null {
  const optionId = text(node.optionId);
  if (optionId !== null) return { kind: "single-select", optionId, name: text(node.name) ?? "" };
  const iterationId = text(node.iterationId);
  if (iterationId !== null) {
    return {
      kind: "iteration",
      iterationId,
      title: text(node.title) ?? "",
      startDate: text(node.startDate) ?? "",
    };
  }
  if (typeof node.number === "number") return { kind: "number", number: node.number };
  const date = text(node.date);
  if (date !== null) return { kind: "date", date };
  const body = text(node.text);
  return body === null ? null : { kind: "text", text: body };
}

/**
 * The project's own fields on an item, keyed by field id. A node with no
 * field id, or a type this does not read (a multi-select, say), is dropped:
 * the item then simply has no value for that field.
 */
export function customValuesOf(fieldValues: unknown): Record<string, ProjectCustomValue> {
  const values: Record<string, ProjectCustomValue> = {};
  for (const raw of nodesOf(fieldValues)) {
    const node = asNode(raw);
    const fieldId = text(asNode(node?.field)?.id);
    if (node === null || fieldId === null) continue;
    const value = customValueOf(node);
    if (value !== null) values[fieldId] = value;
  }
  return values;
}

function toProjectItem(row: Node, content: Node): ProjectItem | null {
  const kind = kindOf(content.__typename);
  if (kind === null) return null;
  const real = kind !== "draft";
  const linked = asNode(content.closedByPullRequestsReferences)?.totalCount;
  const comments = asNode(content.comments)?.totalCount;
  return {
    id: text(content.id) ?? "",
    itemId: text(row.id) ?? "",
    kind,
    title: text(content.title) ?? "",
    url: real ? text(content.url) : null,
    repository: real ? text(asNode(content.repository)?.nameWithOwner) : null,
    number: real && typeof content.number === "number" ? content.number : null,
    state: stateOf(kind, content),
    author: text(asNode(content.author)?.login),
    labels: labelsOf(content.labels),
    assignees: stringsOf(content.assignees, "login"),
    reviewers: reviewersOf(content.reviewRequests),
    milestone: milestoneOf(content.milestone),
    parent: parentOf(content.parent),
    subIssues: subIssuesOf(content.subIssuesSummary),
    linkedPullRequests: typeof linked === "number" ? linked : 0,
    commentsCount: typeof comments === "number" ? comments : 0,
    createdAt: text(content.createdAt) ?? "",
    updatedAt: text(content.updatedAt) ?? "",
    closedAt: text(content.closedAt),
    values: customValuesOf(row.fieldValues),
  };
}

/**
 * The raw item nodes as `ProjectItem`s, in the order GitHub gave them (the
 * project's own order). An item whose content the token cannot see (null) or
 * that is not an issue, pull request or draft is skipped.
 */
export function toProjectItems(nodes: readonly unknown[]): ProjectItem[] {
  const items: ProjectItem[] = [];
  for (const raw of nodes) {
    const row = asNode(raw);
    const content = asNode(row?.content);
    if (row === null || content === null) continue;
    const item = toProjectItem(row, content);
    if (item !== null) items.push(item);
  }
  return items;
}
