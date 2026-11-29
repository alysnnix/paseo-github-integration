import { describe, expect, it } from "vitest";
import { DEFAULT_PROJECT_ITEM_CAP, nextProjectCap, PROJECT_ITEMS_CEILING, PROJECT_ITEMS_STEP } from "./project-limits";

describe("nextProjectCap", () => {
  it("adds one step and never passes the ceiling", () => {
    expect(nextProjectCap(DEFAULT_PROJECT_ITEM_CAP)).toBe(DEFAULT_PROJECT_ITEM_CAP + PROJECT_ITEMS_STEP);
    expect(nextProjectCap(PROJECT_ITEMS_CEILING - 1)).toBe(PROJECT_ITEMS_CEILING);
    expect(nextProjectCap(PROJECT_ITEMS_CEILING)).toBe(PROJECT_ITEMS_CEILING);
  });
});
