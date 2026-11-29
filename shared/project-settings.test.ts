import { describe, expect, it } from "vitest";
import {
  forgetLastProject,
  memoryOf,
  projectKey,
  pruneProjects,
  rememberProject,
  rememberView,
  rememberViewOrder,
  type ProjectSettings,
} from "./project-settings";

const empty: ProjectSettings = { lastProject: null, byProject: {} };
const memory = (seenAt: string) => ({ viewOrder: [], lastViewId: null, seenAt });

describe("pruneProjects", () => {
  it("keeps the most recently seen entries and forgets the oldest, an entry with no date being the oldest", () => {
    const pruned = pruneProjects({ a: memory("2026-11-01"), b: memory("2026-11-03"), c: memory("2026-11-02"), d: memory("") }, 2);
    expect(Object.keys(pruned).sort()).toEqual(["b", "c"]);
  });

  it("keeps everything under the cap", () => {
    expect(Object.keys(pruneProjects({ a: memory("1") }, 5))).toEqual(["a"]);
  });
});

describe("remembering a project and a view", () => {
  it("remembers the project last opened and stamps it seen", () => {
    const next = rememberProject(empty, "noe", 3, "2026-11-29T12:00:00Z");
    expect(next.lastProject).toEqual({ owner: "noe", number: 3 });
    expect(memoryOf(next, "noe", 3).seenAt).toBe("2026-11-29T12:00:00Z");
  });

  it("remembers the tab per project without disturbing the project's other state", () => {
    const withOrder: ProjectSettings = { lastProject: null, byProject: { [projectKey("noe", 3)]: { viewOrder: ["v2", "v1"], lastViewId: null, seenAt: "1" } } };
    const next = rememberView(withOrder, "noe", 3, "v2", "2");
    expect(memoryOf(next, "noe", 3)).toEqual({ viewOrder: ["v2", "v1"], lastViewId: "v2", seenAt: "2" });
    expect(memoryOf(next, "noe", 4).lastViewId).toBeNull();
  });

  it("forgets the last project when the list is left on, and keeps what it remembered about projects", () => {
    const opened = rememberView(rememberProject(empty, "noe", 3, "1"), "noe", 3, "v1", "2");
    const left = forgetLastProject(opened);
    expect(left.lastProject).toBeNull();
    expect(memoryOf(left, "noe", 3).lastViewId).toBe("v1");
  });

  it("keeps at most the cap of remembered projects across saves", () => {
    let settings = empty;
    for (let index = 0; index < 60; index += 1) {
      settings = rememberProject(settings, "noe", index, `2026-11-${String(index).padStart(2, "0")}`);
    }
    expect(Object.keys(settings.byProject)).toHaveLength(50);
    expect(memoryOf(settings, "noe", 59).seenAt).not.toBe("");
    expect(settings.byProject[projectKey("noe", 0)]).toBeUndefined();
  });
});

describe("rememberViewOrder", () => {
  it("keeps the tab order per project, and an empty order means GitHub's", () => {
    const ordered = rememberViewOrder(empty, "noe", 3, ["v2", "v1"], "1");
    expect(memoryOf(ordered, "noe", 3).viewOrder).toEqual(["v2", "v1"]);
    expect(memoryOf(ordered, "noe", 4).viewOrder).toEqual([]);
    expect(memoryOf(rememberViewOrder(ordered, "noe", 3, [], "2"), "noe", 3).viewOrder).toEqual([]);
  });
});
