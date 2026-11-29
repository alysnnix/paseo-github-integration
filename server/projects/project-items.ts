import type { ProjectItem } from "../../shared/projects";
import { labelNodeNames } from "../board/item";

/** The union `content` resolves to; `__typename` is what tells the three apart. */
export interface GhProjectContentNode {
  __typename?: unknown;
  id?: unknown;
  number?: unknown;
  title?: unknown;
  url?: unknown;
  state?: unknown;
  isDraft?: unknown;
  repository?: { nameWithOwner?: unknown };
  author?: { login?: unknown };
  labels?: { nodes?: unknown };
  updatedAt?: unknown;
}

export interface GhProjectItemNode {
  id?: unknown;
  fieldValueByName?: { name?: unknown } | null;
  content?: GhProjectContentNode | null;
}

export interface GhProjectV2Node {
  title?: unknown;
  url?: unknown;
  field?: { options?: unknown } | null;
  items?: {
    totalCount?: unknown;
    pageInfo?: { hasNextPage?: unknown; endCursor?: unknown };
    nodes?: unknown;
  };
}

/** The Status field's option order, when GitHub could resolve it at all. */
export function statusOptionNamesOf(field: GhProjectV2Node["field"]): string[] {
  const options = field?.options;
  if (!Array.isArray(options)) return [];
  const names: string[] = [];
  for (const raw of options) {
    if (typeof raw !== "object" || raw === null) continue;
    const option = raw as { name?: unknown };
    if (typeof option.name === "string") names.push(option.name);
  }
  return names;
}

/** Pull requests carry `isDraft`; a draft note has no open/closed state at all. */
function projectItemStateOf(
  kind: ProjectItem["kind"],
  node: GhProjectContentNode,
): ProjectItem["state"] {
  if (kind === "draft") return null;
  if (kind === "pull-request" && node.isDraft === true) return "draft";
  if (node.state === "OPEN") return "open";
  if (node.state === "MERGED") return "merged";
  if (node.state === "CLOSED") return "closed";
  return null;
}

function toProjectItem(node: GhProjectContentNode, itemId: string): ProjectItem | null {
  const kind: ProjectItem["kind"] | null =
    node.__typename === "Issue"
      ? "issue"
      : node.__typename === "PullRequest"
        ? "pull-request"
        : node.__typename === "DraftIssue"
          ? "draft"
          : null;
  if (kind === null) return null;

  return {
    id: typeof node.id === "string" ? node.id : "",
    itemId,
    kind,
    title: typeof node.title === "string" ? node.title : "",
    url: kind !== "draft" && typeof node.url === "string" ? node.url : null,
    repository:
      kind !== "draft" && typeof node.repository?.nameWithOwner === "string"
        ? node.repository.nameWithOwner
        : null,
    number: kind !== "draft" && typeof node.number === "number" ? node.number : null,
    state: projectItemStateOf(kind, node),
    author: typeof node.author?.login === "string" ? node.author.login : null,
    labels: labelNodeNames(node.labels?.nodes),
    updatedAt: typeof node.updatedAt === "string" ? node.updatedAt : "",
  };
}

/**
 * Groups a project's items by its Status field, in the field's own option
 * order when it could be read at all — a project without a Status field, or
 * one `fieldValueByName` failed to resolve, still groups by whatever name (or
 * lack of one) each item actually carries; only the *order* falls back to
 * insertion order, with the no-status group always last regardless.
 */
export function groupProjectItems(
  order: readonly string[],
  rows: readonly unknown[],
): Array<{ name: string; items: ProjectItem[] }> {
  const groups = new Map<string, ProjectItem[]>();
  for (const raw of rows) {
    if (typeof raw !== "object" || raw === null) continue;
    const row = raw as GhProjectItemNode;
    if (typeof row.content !== "object" || row.content === null) continue;
    const item = toProjectItem(row.content, typeof row.id === "string" ? row.id : "");
    if (item === null) continue;
    const statusName = typeof row.fieldValueByName?.name === "string" ? row.fieldValueByName.name : "";
    const bucket = groups.get(statusName);
    if (bucket === undefined) groups.set(statusName, [item]);
    else bucket.push(item);
  }

  const names = [...groups.keys()].sort((a, b) => {
    if (a === "") return 1;
    if (b === "") return -1;
    const orderA = order.indexOf(a);
    const orderB = order.indexOf(b);
    if (orderA === -1 && orderB === -1) return 0;
    if (orderA === -1) return 1;
    if (orderB === -1) return -1;
    return orderA - orderB;
  });

  return names.map((name) => ({ name, items: groups.get(name) ?? [] }));
}
