import { describe, expect, it } from "vitest";
import { DEFAULT_PROJECT_ITEM_CAP } from "../../shared/project-limits";
import type { GraphqlError } from "../github/graphql";
import { loadProjectViews, planMembership, readMembership, toProjectView, toRawViews, type RunGraphql } from "./project-views";

const raw = (id: string, filter: string, layout = "TABLE_LAYOUT") => ({
  id,
  number: 1,
  name: id,
  layout,
  filter,
  groupByFieldIds: [],
  columnFieldIds: [],
  sortBy: [],
  visibleFieldIds: [],
});

describe("toRawViews", () => {
  it("keeps GitHub's order and an unknown layout string as it is", () => {
    const views = toRawViews({
      nodes: [
        { id: "b", number: 2, name: "Second", layout: "SOMETHING_NEW", filter: "is:open" },
        { id: "a", number: 1, name: "First", layout: "BOARD_LAYOUT", filter: "" },
        { number: 3, name: "no id" },
      ],
    });
    expect(views.map((view) => view.id)).toEqual(["b", "a"]);
    expect(views[0]?.layout).toBe("SOMETHING_NEW");
  });
});

describe("toRawViews view settings", () => {
  it("reads group, column, sort and visible field ids in order; an unknown direction is ASC", () => {
    const [view] = toRawViews({
      nodes: [
        {
          id: "v",
          number: 1,
          name: "V",
          layout: "BOARD_LAYOUT",
          filter: "",
          groupByFields: { nodes: [{ id: "F_ms" }] },
          verticalGroupByFields: { nodes: [{ id: "F_status" }] },
          sortByFields: {
            nodes: [
              { direction: "DESC", field: { id: "F_ms" } },
              { direction: "SIDEWAYS", field: { id: "F_status" } },
              { direction: "ASC", field: {} },
            ],
          },
          fields: { nodes: [{ id: "F_title" }, { id: "F_labels" }, {}] },
        },
      ],
    });
    expect(view?.groupByFieldIds).toEqual(["F_ms"]);
    expect(view?.columnFieldIds).toEqual(["F_status"]);
    expect(view?.sortBy).toEqual([
      { fieldId: "F_ms", direction: "DESC" },
      { fieldId: "F_status", direction: "ASC" },
    ]);
    expect(view?.visibleFieldIds).toEqual(["F_title", "F_labels"]);
  });
});

describe("planMembership", () => {
  it("shares one alias between identical filters and skips blank ones", () => {
    const { filters, aliasOf } = planMembership([
      raw("a", "is:open"),
      raw("b", "  "),
      raw("c", "is:open"),
      raw("d", "status:Done"),
    ]);
    expect(filters).toEqual(["is:open", "status:Done"]);
    expect(aliasOf.get("is:open")).toBe(0);
    expect(aliasOf.get("status:Done")).toBe(1);
    expect(aliasOf.has("")).toBe(false);
  });
});

describe("readMembership", () => {
  const page = { totalCount: 1, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [{ id: "PVTI_1" }] };

  it("pins an alias error on that filter alone and ignores the other owner's NOT_FOUND", () => {
    const entries = readMembership(
      { v0: page },
      [
        { message: "Could not resolve to an Organization", path: ["asOrg"] },
        { message: "bad filter", path: ["asUser", "projectV2", "v1"] },
      ],
      "asUser",
      2,
    );
    expect(entries[0]).toEqual({ page: { nodes: ["PVTI_1"], hasNextPage: false, endCursor: null, totalCount: 1 } });
    expect(entries[1]).toEqual({ error: "bad filter" });
  });

  it("explains a missing alias that has no error of its own", () => {
    const [entry] = readMembership({}, [], "asUser", 1);
    expect(entry).toEqual({ error: "GitHub returned no result for this filter." });
  });
});

describe("toProjectView", () => {
  it("shows every item (null ids) for a view without a filter or with a filter that failed", () => {
    expect(toProjectView(raw("a", ""), null).itemIds).toBeNull();
    const failed = toProjectView(raw("a", "is:open"), { error: "boom", transient: false });
    expect(failed.itemIds).toBeNull();
    expect(failed.filterError).toBe("boom");
  });

  it("carries the matched ids and whether more matched than were fetched", () => {
    const view = toProjectView(raw("a", "is:open"), { ids: ["x"], truncated: true, interrupted: false });
    expect(view).toMatchObject({ itemIds: ["x"], matchesTruncated: true, filterError: null });
  });
});

// --- loadProjectViews, with GitHub's GraphQL replaced by a fake ---------------------------------

const NOT_AN_ORG = { message: "Could not resolve to an Organization", path: ["asOrg"] };
const viewsAnswer = (filters: string[]) => ({
  data: {
    asUser: {
      projectV2: {
        views: { nodes: filters.map((filter, index) => ({ id: `V${index}`, number: index + 1, name: `V${index}`, layout: "TABLE_LAYOUT", filter })) },
      },
    },
    asOrg: null,
  },
  errors: [NOT_AN_ORG],
});
const idsPage = (ids: string[], next: string | null) => ({
  totalCount: ids.length,
  pageInfo: { hasNextPage: next !== null, endCursor: next },
  nodes: ids.map((id) => ({ id })),
});
const membershipAnswer = (aliases: Record<string, unknown>, errors: GraphqlError[] = []) => ({
  data: { asUser: { projectV2: aliases }, asOrg: null },
  errors: [NOT_AN_ORG, ...errors],
});
const isMembership = (args: readonly string[]) => args.some((arg) => arg.startsWith("query=") && arg.includes("fragment Ids"));
const filterCount = (args: readonly string[]) => args.filter((arg) => /^q\d+=/.test(arg)).length;

describe("loadProjectViews", () => {
  it("runs more than ten filters as two membership calls, and each view gets its own ids", async () => {
    const filters = Array.from({ length: 11 }, (_, index) => `label:l${index}`);
    const calls: number[] = [];
    const run: RunGraphql = async (args) => {
      if (!isMembership(args)) return viewsAnswer(filters);
      calls.push(filterCount(args));
      const aliases: Record<string, unknown> = {};
      for (let index = 0; index < filterCount(args); index += 1) aliases[`v${index}`] = idsPage([`PVTI_${calls.length}_${index}`], null);
      return membershipAnswer(aliases);
    };
    const result = await loadProjectViews("noe", 3, DEFAULT_PROJECT_ITEM_CAP, run);
    expect(calls.sort((a, b) => b - a)).toEqual([10, 1]);
    expect(result.views).toHaveLength(11);
    expect(result.views.every((view) => view.itemIds !== null && view.itemIds.length === 1)).toBe(true);
    expect(result.interrupted).toBe(false);
  });

  it("keeps the first page and marks the answer partial when a page of matches is lost", async () => {
    const run: RunGraphql = async (args) => {
      if (!isMembership(args)) return viewsAnswer(["is:open"]);
      if (args.some((arg) => arg.startsWith("after="))) throw new Error("gh died");
      return membershipAnswer({ v0: idsPage(["PVTI_a"], "cursor-1") });
    };
    const result = await loadProjectViews("noe", 3, DEFAULT_PROJECT_ITEM_CAP, run);
    expect(result.views[0]).toMatchObject({ itemIds: ["PVTI_a"], matchesTruncated: true });
    expect(result.interrupted).toBe(true);
  });

  it("reports a filter GitHub rejected, but does not keep the answer out of the cache for it", async () => {
    const run: RunGraphql = async (args) =>
      isMembership(args)
        ? membershipAnswer({}, [{ message: "bad filter", path: ["asUser", "projectV2", "v0"] }])
        : viewsAnswer(["status:"]);
    const result = await loadProjectViews("noe", 3, DEFAULT_PROJECT_ITEM_CAP, run);
    expect(result.views[0]).toMatchObject({ itemIds: null, filterError: "bad filter" });
    expect(result.interrupted).toBe(false);
  });

  it("treats a failed call for a filter as worth retrying: shown with its message, and not cached", async () => {
    const run: RunGraphql = async (args) => {
      if (isMembership(args)) throw new Error("network down");
      return viewsAnswer(["is:open"]);
    };
    const result = await loadProjectViews("noe", 3, DEFAULT_PROJECT_ITEM_CAP, run);
    expect(result.views[0]).toMatchObject({ itemIds: null, filterError: "network down" });
    expect(result.interrupted).toBe(true);
  });

  it("never throws: a failed views call is reported and the project still loads", async () => {
    const run: RunGraphql = async () => {
      throw new Error("no scope");
    };
    expect(await loadProjectViews("noe", 3, DEFAULT_PROJECT_ITEM_CAP, run)).toEqual({ views: [], fields: [], error: "no scope", interrupted: true });
  });
});
