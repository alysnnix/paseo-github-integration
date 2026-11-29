import { describe, expect, it } from "vitest";
import { prepareGraphqlArgs } from "../github/rate-limit";
import { membershipArgs, membershipQuery, projectNodeOf } from "./project-query";
import { PROJECT_SCOPE_MESSAGE } from "./scope";

describe("membershipQuery", () => {
  it("declares one $qN and one vN alias per filter under both owner kinds", () => {
    const query = membershipQuery(3, false);
    for (const index of [0, 1, 2]) {
      expect(query).toContain(`$q${index}: String!`);
      expect(query.match(new RegExp(`v${index}: items\\(first: 100, query: \\$q${index}\\)`, "g"))).toHaveLength(2);
    }
    expect(query).not.toContain("$after");
  });

  it("adds the cursor variable and argument to the continuation form", () => {
    const query = membershipQuery(1, true);
    expect(query).toContain("$after: String!");
    expect(query).toContain("v0: items(first: 100, after: $after, query: $q0)");
  });
});

describe("membershipArgs", () => {
  it("passes filters as -f variables and never writes them into the query", () => {
    const filter = 'milestone:"M2" -status:Done';
    const args = membershipArgs("octo", 3, [filter, "is:open"]);
    const query = args.find((arg) => arg.startsWith("query="));
    expect(query).toBeDefined();
    expect(query).not.toContain("milestone");
    expect(args[args.indexOf(`q0=${filter}`) - 1]).toBe("-f");
    expect(args[args.indexOf("q1=is:open") - 1]).toBe("-f");
    // `-F` would read @path as a file and type `true` or `12`; only the number may use it.
    const typed = args.filter((arg, index) => args[index - 1] === "-F");
    expect(typed).toEqual(["number=3"]);
  });

  it("appends the cursor with -f", () => {
    const args = membershipArgs("octo", 3, ["is:open"], "abc");
    expect(args[args.indexOf("after=abc") - 1]).toBe("-f");
  });

  it("gets the rate-limit reading at the operation root, not inside the fragment", () => {
    const args = prepareGraphqlArgs(membershipArgs("octo", 3, ["is:open"]));
    const query = args.find((arg) => arg.startsWith("query=")) ?? "";
    const rateLimit = query.indexOf("rateLimit {");
    expect(rateLimit).toBeGreaterThan(query.indexOf("query($owner"));
    expect(query.indexOf("fragment Ids")).toBeLessThan(query.indexOf("query($owner"));
  });
});

describe("projectNodeOf", () => {
  it("picks the organisation node and ignores the user alias that was not found", () => {
    const node = { title: "T" };
    const picked = projectNodeOf(
      {
        data: { asUser: null, asOrg: { projectV2: node } },
        errors: [{ message: "Could not resolve to a User", path: ["asUser"] }],
      },
      "acme",
      1,
    );
    expect(picked).toEqual({ node, alias: "asOrg" });
  });

  it("throws the command to run when the token has no project scope", () => {
    expect(() =>
      projectNodeOf({ data: null, errors: [{ message: "needs read:project", type: "INSUFFICIENT_SCOPES" }] }, "a", 1),
    ).toThrow(PROJECT_SCOPE_MESSAGE);
  });

  it("says the project was not found when neither alias resolved", () => {
    expect(() => projectNodeOf({ data: { asUser: null, asOrg: null }, errors: [] }, "a", 9)).toThrow(
      "Project a/9 was not found.",
    );
  });
});
