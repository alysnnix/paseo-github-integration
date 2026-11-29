import { describe, expect, it } from "vitest";
import { DEFAULT_PROJECT_ITEM_CAP } from "../../shared/project-limits";
import { projectCacheKey } from "./project-cache-key";

describe("projectCacheKey", () => {
  it("keeps the key it always had for the default cap, so older entries are still found", () => {
    expect(projectCacheKey("noe", 3, DEFAULT_PROJECT_ITEM_CAP)).toBe("noe\u00003");
  });

  it("gives any other cap its own entry", () => {
    expect(projectCacheKey("noe", 3, 2000)).toBe("noe\u00003\u00002000");
    expect(projectCacheKey("noe", 3, 2000)).not.toBe(projectCacheKey("noe", 3, 3000));
  });
});
