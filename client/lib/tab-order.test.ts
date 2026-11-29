import { describe, expect, it } from "vitest";
import { dropIndex, liveShifts, moveView, orderViews, reorder } from "./tab-order";

const views = ["board", "milestone", "now", "tree"].map((id) => ({ id }));
const ids = (list: readonly { id: string }[]) => list.map((view) => view.id);

describe("orderViews", () => {
  it("puts the saved order first, appends views it has not seen, and drops deleted ones", () => {
    expect(ids(orderViews(views, ["tree", "gone", "board"]))).toEqual(["tree", "board", "milestone", "now"]);
  });

  it("is GitHub's order when nothing is saved, and ignores a repeated id", () => {
    expect(ids(orderViews(views, []))).toEqual(["board", "milestone", "now", "tree"]);
    expect(ids(orderViews(views, ["now", "now"]))).toEqual(["now", "board", "milestone", "tree"]);
  });
});

describe("moveView and reorder", () => {
  const order = ["board", "milestone", "now", "tree"];

  it("moves a tab one place, and moving past either edge or an unknown tab changes nothing", () => {
    expect(moveView(order, "now", -1)).toEqual(["board", "now", "milestone", "tree"]);
    expect(moveView(order, "now", 1)).toEqual(["board", "milestone", "tree", "now"]);
    expect(moveView(order, "board", -1)).toEqual(order);
    expect(moveView(order, "tree", 1)).toEqual(order);
    expect(moveView(order, "nope", 1)).toEqual(order);
  });

  it("puts a tab at a position among the others, clamped to the ends", () => {
    expect(reorder(order, "tree", 0)).toEqual(["tree", "board", "milestone", "now"]);
    expect(reorder(order, "board", 99)).toEqual(["milestone", "now", "tree", "board"]);
    expect(reorder(order, "nope", 1)).toEqual(order);
  });
});

describe("dropIndex", () => {
  it("counts the other tabs whose centre is left of the dragged tab's", () => {
    const others = [40, 140, 240];
    expect(dropIndex(others, 10)).toBe(0);
    expect(dropIndex(others, 150)).toBe(2);
    expect(dropIndex(others, 500)).toBe(3);
    expect(dropIndex([], 50)).toBe(0);
  });
});

describe("liveShifts", () => {
  const order = ["a", "b", "c", "d"];
  const shifts = (id: string, to: number) => Object.fromEntries(liveShifts(order, id, to, 50));

  it("slides the tabs the dragged one has passed towards where it was", () => {
    // Dragging "a" past "b" and "c": they move left, "d" stays.
    expect(shifts("a", 2)).toEqual({ b: -50, c: -50, d: 0 });
    // Dragging "d" back before "b": "b" and "c" move right, "a" stays.
    expect(shifts("d", 1)).toEqual({ a: 0, b: 50, c: 50 });
  });

  it("moves nothing while the dragged tab is still over its own place", () => {
    expect(shifts("b", 1)).toEqual({ a: 0, c: 0, d: 0 });
    expect(shifts("a", 0)).toEqual({ b: 0, c: 0, d: 0 });
  });

  it("agrees with the order a drop produces", () => {
    for (const [dragged, to] of [["a", 3], ["d", 0], ["b", 2], ["c", 0]] as const) {
      const moved = liveShifts(order, dragged, to, 1);
      const dropped = reorder(order, dragged, to);
      // A tab shifted left must now come before the dragged tab, and a tab shifted right after it.
      for (const [id, shift] of moved) {
        if (shift < 0) expect(dropped.indexOf(id)).toBeLessThan(dropped.indexOf(dragged));
        if (shift > 0) expect(dropped.indexOf(id)).toBeGreaterThan(dropped.indexOf(dragged));
      }
    }
  });

  it("knows no tab it was not given", () => {
    expect(liveShifts(order, "zzz", 1, 50).size).toBe(0);
  });
});
