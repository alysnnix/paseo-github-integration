import { describe, expect, it } from "vitest";
import type { ProjectItem, ProjectView } from "../../shared/projects";
import { columnsInView, layoutNote, selectView, viewItemCount, viewUrl } from "./project-views";

const item = (itemId: string): ProjectItem => ({
  id: `I_${itemId}`,
  itemId,
  kind: "issue",
  title: itemId,
  url: null,
  repository: null,
  number: null,
  state: "open",
  author: null,
  labels: [],
  updatedAt: "",
});

const view = (id: string, itemIds: string[] | null): ProjectView => ({
  id,
  number: 1,
  name: id,
  layout: "TABLE_LAYOUT",
  filter: itemIds === null ? "" : "is:open",
  itemIds,
  filterError: null,
  matchesTruncated: false,
});

const columns = [
  { name: "Backlog", items: [item("a"), item("b")] },
  { name: "Done", items: [item("c")] },
];

describe("columnsInView", () => {
  it("keeps matched items in column order and drops columns the filter emptied", () => {
    const result = columnsInView(columns, view("v", ["b", "z"]));
    expect(result.map((column) => [column.name, column.items.map((i) => i.itemId)])).toEqual([["Backlog", ["b"]]]);
  });

  it("shows every item when the view has no ids", () => {
    expect(columnsInView(columns, view("v", null))).toHaveLength(2);
    expect(columnsInView(columns, null)).toHaveLength(2);
  });
});

describe("viewItemCount", () => {
  it("ignores ids of items that were never loaded", () => {
    expect(viewItemCount(columns, view("v", ["a", "c", "never-fetched"]))).toBe(2);
    expect(viewItemCount(columns, view("v", null))).toBe(3);
  });
});

describe("selectView", () => {
  const views = [view("one", null), view("two", null)];
  it("returns the picked view, else the first, else null", () => {
    expect(selectView(views, "two")?.id).toBe("two");
    expect(selectView(views, "gone")?.id).toBe("one");
    expect(selectView(views, null)?.id).toBe("one");
    expect(selectView([], "x")).toBeNull();
  });
});

describe("viewUrl and layoutNote", () => {
  it("appends /views/N and tolerates a trailing slash", () => {
    expect(viewUrl("https://github.com/users/a/projects/3", 4)).toBe("https://github.com/users/a/projects/3/views/4");
    expect(viewUrl("https://github.com/users/a/projects/3/", 4)).toBe("https://github.com/users/a/projects/3/views/4");
  });

  it("notes only the layouts it cannot draw", () => {
    expect(layoutNote("BOARD_LAYOUT")).toBeNull();
    expect(layoutNote("TABLE_LAYOUT")).toBeNull();
    expect(layoutNote("ROADMAP_LAYOUT")).toContain("Roadmap");
    expect(layoutNote("FUTURE_LAYOUT")).not.toBeNull();
  });
});
