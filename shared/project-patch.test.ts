import { describe, expect, it } from "vitest";
import { withItemState } from "./project-patch";

const answer = {
  title: "P",
  items: [
    { id: "PR_1", itemId: "PVTI_1", state: "open" as const },
    { id: "PR_2", itemId: "PVTI_2", state: "open" as const },
  ],
};

describe("withItemState", () => {
  it("patches only the item with the matching content id and keeps everything else", () => {
    const patched = withItemState(answer, "PR_1", "merged");
    expect(patched.items.map((item) => item.state)).toEqual(["merged", "open"]);
    expect(patched.title).toBe("P");
    expect(patched.items[0]?.itemId).toBe("PVTI_1");
    expect(answer.items[0]?.state).toBe("open");
  });

  it("matches the content id, not the project-item id", () => {
    expect(withItemState(answer, "PVTI_1", "merged")).toBe(answer);
  });

  it("returns the answer itself when nothing matches or the state is already set", () => {
    expect(withItemState(answer, "PR_9", "merged")).toBe(answer);
    const merged = withItemState(answer, "PR_1", "merged");
    expect(withItemState(merged, "PR_1", "merged")).toBe(merged);
  });
});
