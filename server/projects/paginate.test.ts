import { describe, expect, it } from "vitest";
import { collectPages, estimateWalkPoints, type Page } from "./paginate";

function page(nodes: number[], next: string | null, totalCount = 0): Page<number> {
  return { nodes, hasNextPage: next !== null, endCursor: next, totalCount };
}

describe("collectPages", () => {
  it("passes each endCursor on and stops when there is no next page", async () => {
    const cursors: Array<string | null> = [];
    const result = await collectPages<number>(async (cursor) => {
      cursors.push(cursor);
      if (cursor === null) return page([1, 2], "a", 5);
      if (cursor === "a") return page([3, 4], "b", 5);
      return page([5], null, 5);
    });
    expect(cursors).toEqual([null, "a", "b"]);
    expect(result).toEqual({ nodes: [1, 2, 3, 4, 5], totalCount: 5, truncated: false, interrupted: false });
  });

  it("stops at the cap and says more exist", async () => {
    const result = await collectPages<number>(
      async (cursor) => (cursor === null ? page([1, 2], "a", 9) : page([3, 4], "b", 9)),
      3,
    );
    expect(result.nodes).toEqual([1, 2, 3]);
    expect(result.truncated).toBe(true);
    expect(result.interrupted).toBe(false);
  });

  it("is not truncated when the cap is reached exactly on the last page", async () => {
    const result = await collectPages<number>(async () => page([1, 2], null, 2), 2);
    expect(result).toEqual({ nodes: [1, 2], totalCount: 2, truncated: false, interrupted: false });
  });

  it("keeps a partial result when a later page fails", async () => {
    const result = await collectPages<number>(async (cursor) => {
      if (cursor === null) return page([1, 2], "a", 4);
      throw new Error("rate limited");
    });
    expect(result).toEqual({ nodes: [1, 2], totalCount: 4, truncated: true, interrupted: true });
  });

  it("retries a failed later page once before giving up", async () => {
    let attempts = 0;
    const result = await collectPages<number>(async (cursor) => {
      if (cursor === null) return page([1], "a", 2);
      attempts += 1;
      if (attempts === 1) throw new Error("gh died");
      return page([2], null, 2);
    });
    expect(attempts).toBe(2);
    expect(result).toEqual({ nodes: [1, 2], totalCount: 2, truncated: false, interrupted: false });
  });

  it("does not retry the first page", async () => {
    let calls = 0;
    await expect(
      collectPages<number>(async () => {
        calls += 1;
        throw new Error("no scope");
      }),
    ).rejects.toThrow("no scope");
    expect(calls).toBe(1);
  });

  it("throws when the first page fails", async () => {
    await expect(
      collectPages<number>(async () => {
        throw new Error("not found");
      }),
    ).rejects.toThrow("not found");
  });

  it("ends the walk on a repeated or missing cursor instead of looping", async () => {
    const repeated = await collectPages<number>(async () => page([1], "same", 10));
    expect(repeated.interrupted).toBe(true);
    expect(repeated.nodes).toEqual([1, 1]);

    const missing = await collectPages<number>(async () => ({
      nodes: [1],
      hasNextPage: true,
      endCursor: null,
      totalCount: 10,
    }));
    expect(missing).toMatchObject({ nodes: [1], truncated: true, interrupted: true });
  });
});

describe("estimateWalkPoints", () => {
  it("is about five points a page of 100, rounded up", () => {
    expect(estimateWalkPoints(100)).toBe(5);
    expect(estimateWalkPoints(101)).toBe(10);
    expect(estimateWalkPoints(2000)).toBe(100);
  });
});
