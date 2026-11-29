import { describe, expect, it } from "vitest";
import { customValuesOf, toProjectItems } from "./project-items";

const issueRow = {
  id: "PVTI_1",
  fieldValues: {
    nodes: [
      { optionId: "o1", name: "Backlog", field: { id: "F_status" } },
      { iterationId: "i1", title: "Sprint 4", startDate: "2026-11-02", field: { id: "F_iter" } },
      { number: 3, field: { id: "F_points" } },
      { date: "2026-12-01", field: { id: "F_due" } },
      { text: "note", field: { id: "F_note" } },
      { text: "no field id" },
      { somethingNew: true, field: { id: "F_other" } },
      {},
    ],
  },
  content: {
    __typename: "Issue",
    id: "I_1",
    number: 7,
    title: "Walk",
    url: "https://github.com/o/r/issues/7",
    state: "OPEN",
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-02T00:00:00Z",
    closedAt: null,
    repository: { nameWithOwner: "o/r" },
    author: { login: "ada" },
    labels: { nodes: [{ name: "feature", color: "a2eeef" }, { color: "x" }] },
    assignees: { nodes: [{ login: "ada" }, { login: "bo" }] },
    milestone: { id: "M_1", title: "M2", dueOn: null },
    parent: { id: "I_0", number: 1, title: "Epic", url: "u", repository: { nameWithOwner: "o/r" } },
    subIssuesSummary: { total: 5, completed: 2 },
    closedByPullRequestsReferences: { totalCount: 1 },
  },
};

describe("customValuesOf", () => {
  it("maps fieldValues to values keyed by field id, dropping nodes with no field id or an unknown type", () => {
    expect(customValuesOf(issueRow.fieldValues)).toEqual({
      F_status: { kind: "single-select", optionId: "o1", name: "Backlog" },
      F_iter: { kind: "iteration", iterationId: "i1", title: "Sprint 4", startDate: "2026-11-02" },
      F_points: { kind: "number", number: 3 },
      F_due: { kind: "date", date: "2026-12-01" },
      F_note: { kind: "text", text: "note" },
    });
  });
});

describe("toProjectItems", () => {
  it("reads milestone, parent, labels with colour, assignees, sub-issues and linked PRs from content", () => {
    const [item] = toProjectItems([issueRow]);
    expect(item).toMatchObject({
      id: "I_1",
      itemId: "PVTI_1",
      kind: "issue",
      state: "open",
      repository: "o/r",
      number: 7,
      labels: [{ name: "feature", color: "a2eeef" }],
      assignees: ["ada", "bo"],
      milestone: { id: "M_1", title: "M2", dueOn: null },
      parent: { id: "I_0", number: 1, title: "Epic", url: "u", repository: "o/r" },
      subIssues: { total: 5, completed: 2 },
      linkedPullRequests: 1,
      createdAt: "2026-10-01T00:00:00Z",
      closedAt: null,
    });
  });

  it("gives a draft nulls for what a note does not have, and no sub-issue progress for 0 of 0", () => {
    const [draft, noSubs] = toProjectItems([
      { id: "PVTI_2", content: { __typename: "DraftIssue", id: "D_1", title: "Idea", createdAt: "c", updatedAt: "u" } },
      { id: "PVTI_3", content: { ...issueRow.content, subIssuesSummary: { total: 0, completed: 0 } } },
    ]);
    expect(draft).toMatchObject({ kind: "draft", url: null, repository: null, number: null, state: null, milestone: null });
    expect(noSubs?.subIssues).toBeNull();
  });

  it("reads the comment count, and gives 0 when it is absent or for a draft", () => {
    const [withCount, without, draft] = toProjectItems([
      { id: "PVTI_a", content: { ...issueRow.content, comments: { totalCount: 4 } } },
      { id: "PVTI_b", content: { ...issueRow.content } },
      { id: "PVTI_c", content: { __typename: "DraftIssue", id: "D", title: "x", createdAt: "c", updatedAt: "u" } },
    ]);
    expect(withCount?.commentsCount).toBe(4);
    expect(without?.commentsCount).toBe(0);
    expect(draft?.commentsCount).toBe(0);
  });

  it("skips null content and keeps the project's order", () => {
    const items = toProjectItems([
      { id: "PVTI_a", content: { ...issueRow.content, id: "I_a" } },
      { id: "PVTI_hidden", content: null },
      { id: "PVTI_b", content: { ...issueRow.content, id: "I_b" } },
    ]);
    expect(items.map((item) => item.itemId)).toEqual(["PVTI_a", "PVTI_b"]);
  });
});
