import type { GraphqlResult } from "../github/graphql";
import type { GhProjectV2Node } from "./project-items";
import { needsProjectScope, PROJECT_SCOPE_MESSAGE } from "./scope";

/** The Status field's own single-select name, read by `fieldValueByName` and `field`. */
const STATUS_FIELD_NAME = "Status";

/** Which owner kind answered: the query asks both because it cannot know which one `owner` is. */
export type OwnerAlias = "asUser" | "asOrg";

/**
 * One page of items plus the header fields. Item nodes carry their own `id`
 * (the project-item id a view's filter answers with) beside the content's.
 */
export const PROJECT_PAGE_QUERY = `fragment ProjectFields on ProjectV2 {
  title
  url
  field(name: "${STATUS_FIELD_NAME}") {
    ... on ProjectV2SingleSelectField {
      options { name }
    }
  }
  items(first: 100, after: $after) {
    totalCount
    pageInfo { hasNextPage endCursor }
    nodes {
      id
      fieldValueByName(name: "${STATUS_FIELD_NAME}") {
        ... on ProjectV2ItemFieldSingleSelectValue { name }
      }
      content {
        __typename
        ... on Issue {
          id
          number
          title
          url
          state
          repository { nameWithOwner }
          author { login }
          labels(first: 20) { nodes { name } }
          updatedAt
        }
        ... on PullRequest {
          id
          number
          title
          url
          state
          isDraft
          repository { nameWithOwner }
          author { login }
          labels(first: 20) { nodes { name } }
          updatedAt
        }
        ... on DraftIssue {
          id
          title
          updatedAt
        }
      }
    }
  }
}

query($owner: String!, $number: Int!, $after: String) {
  asUser: user(login: $owner) { projectV2(number: $number) { ...ProjectFields } }
  asOrg: organization(login: $owner) { projectV2(number: $number) { ...ProjectFields } }
}`;

/** A project's saved views: name, layout, filter. Cheap, and independent of the item pages. */
export const PROJECT_VIEWS_QUERY = `fragment ViewFields on ProjectV2 {
  views(first: 50) { nodes { id number name layout filter } }
}

query($owner: String!, $number: Int!) {
  asUser: user(login: $owner) { projectV2(number: $number) { ...ViewFields } }
  asOrg: organization(login: $owner) { projectV2(number: $number) { ...ViewFields } }
}`;

/** Ids only: a filter's answer is membership, and the items are already fetched. */
const IDS_FRAGMENT = `fragment Ids on ProjectV2ItemConnection {
  totalCount
  pageInfo { hasNextPage endCursor }
  nodes { id }
}`;

/** The alias a filter's membership comes back under: `v0`, `v1`, … */
export function membershipAlias(index: number): string {
  return `v${index}`;
}

/**
 * Asks GitHub which items pass each filter. Every filter is a `$qN` variable,
 * never text in the query: a filter is user-authored and can hold quotes and
 * braces. `continuation` is the one-filter variant that follows an
 * `endCursor` when a filter matches more than one page.
 */
export function membershipQuery(aliasCount: number, continuation: boolean): string {
  const variables = Array.from({ length: aliasCount }, (_, index) => `$q${index}: String!`);
  if (continuation) variables.push("$after: String!");
  const afterArg = continuation ? "after: $after, " : "";
  const fields = Array.from(
    { length: aliasCount },
    (_, index) =>
      `${membershipAlias(index)}: items(first: 100, ${afterArg}query: $q${index}) { ...Ids }`,
  ).join("\n      ");
  const project = `projectV2(number: $number) {\n      ${fields}\n    }`;
  return `${IDS_FRAGMENT}

query($owner: String!, $number: Int!, ${variables.join(", ")}) {
  asUser: user(login: $owner) { ${project} }
  asOrg: organization(login: $owner) { ${project} }
}`;
}

/**
 * The `gh` arguments for one membership call. Filters go in with `-f`, which
 * passes the text as is; `-F` would read `@path` as a file and turn `true` or
 * `12` into typed values, which a filter must never be.
 */
export function membershipArgs(
  owner: string,
  number: number,
  filters: readonly string[],
  after?: string,
): string[] {
  const args = [
    "api",
    "graphql",
    "-f",
    `query=${membershipQuery(filters.length, after !== undefined)}`,
    "-f",
    `owner=${owner}`,
    "-F",
    `number=${number}`,
  ];
  filters.forEach((filter, index) => args.push("-f", `q${index}=${filter}`));
  if (after !== undefined) args.push("-f", `after=${after}`);
  return args;
}

/**
 * The project node out of a user-or-organisation answer. One of the two
 * aliases always comes back null (and reports NOT_FOUND), so this picks the
 * one that resolved; a token without `read:project` has no data at all and
 * gets the command to run instead.
 */
export function projectNodeOf(
  result: GraphqlResult,
  owner: string,
  number: number,
): { node: GhProjectV2Node; alias: OwnerAlias } {
  const { data, errors } = result;
  if (data === null) {
    if (needsProjectScope(errors)) throw new Error(PROJECT_SCOPE_MESSAGE);
    throw new Error(errors.map((error) => error.message).join(" ") || "GitHub returned no data.");
  }
  const asUser = data.asUser as { projectV2?: GhProjectV2Node | null } | null;
  const asOrg = data.asOrg as { projectV2?: GhProjectV2Node | null } | null;
  if (asUser?.projectV2 !== null && asUser?.projectV2 !== undefined) {
    return { node: asUser.projectV2, alias: "asUser" };
  }
  if (asOrg?.projectV2 !== null && asOrg?.projectV2 !== undefined) {
    return { node: asOrg.projectV2, alias: "asOrg" };
  }
  const message = errors.map((error) => error.message).join(" ");
  throw new Error(message !== "" ? message : `Project ${owner}/${number} was not found.`);
}
