import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { injectRateLimit, prepareGraphqlArgs } from "./rate-limit";

const SIBLING = "rateLimit { cost remaining limit resetAt }";

const QUERY = `query($login: String!) {
  user(login: $login) { id }
}`;

const SHORTHAND = `{ viewer { login } }`;

const MUTATION = `mutation($id: ID!, $body: String!) {
  addPullRequestReview(input: { pullRequestId: $id, event: APPROVE, body: $body }) {
    pullRequestReview { state }
  }
}`;

const FRAGMENT_PREFIXED_MUTATION = `fragment Item on PullRequest { id }
mutation($id: ID!) {
  mergePullRequest(input: { pullRequestId: $id, mergeMethod: SQUASH }) {
    pullRequest { ...Item }
  }
}`;

/** Every backtick-quoted GraphQL mutation the plugin actually sends, read off the modules that hold them. */
function shippedMutations(): string[] {
  const here = dirname(fileURLToPath(import.meta.url));
  const sources = ["review.ts", "labels.ts"];
  const found: string[] = [];
  for (const source of sources) {
    const text = readFileSync(join(here, "..", "items", source), "utf8");
    for (const match of text.matchAll(/`(mutation[\s\S]*?)`/g)) {
      if (match[1] !== undefined) found.push(match[1]);
    }
  }
  return found;
}

describe("injectRateLimit", () => {
  it("adds the sibling to a named query, beside the operation's own fields", () => {
    const injected = injectRateLimit(QUERY);
    expect(injected).toContain(SIBLING);
    expect(injected.indexOf(SIBLING)).toBeLessThan(injected.indexOf("user(login:"));
  });

  it("adds the sibling to the anonymous shorthand, which is a query", () => {
    expect(injectRateLimit(SHORTHAND)).toContain(SIBLING);
  });

  it("adds the sibling past a leading fragment, not inside it", () => {
    const query = `fragment Item on PullRequest { id }\nquery { viewer { login } }`;
    const injected = injectRateLimit(query);
    expect(injected).toContain(SIBLING);
    expect(injected.indexOf(SIBLING)).toBeGreaterThan(injected.indexOf("fragment Item"));
    expect(injected).toContain("fragment Item on PullRequest { id }");
  });

  it("leaves a mutation alone: GitHub rejects the whole request over the field", () => {
    expect(injectRateLimit(MUTATION)).toBe(MUTATION);
  });

  it("leaves a fragment-prefixed mutation alone", () => {
    expect(injectRateLimit(FRAGMENT_PREFIXED_MUTATION)).toBe(FRAGMENT_PREFIXED_MUTATION);
  });

  it("leaves a subscription alone", () => {
    const subscription = `subscription { thing { id } }`;
    expect(injectRateLimit(subscription)).toBe(subscription);
  });

  it("leaves every mutation the plugin ships unchanged", () => {
    const mutations = shippedMutations();
    expect(mutations.length).toBeGreaterThanOrEqual(3);
    for (const mutation of mutations) expect(injectRateLimit(mutation)).toBe(mutation);
  });
});

describe("prepareGraphqlArgs", () => {
  it("rewrites the query argument of a read", () => {
    const args = prepareGraphqlArgs(["api", "graphql", "-f", `query=${QUERY}`]);
    expect(args[3]).toContain(SIBLING);
  });

  it("passes a write's argument through untouched", () => {
    const args = ["api", "graphql", "-f", `query=${MUTATION}`, "-f", "id=PR_1"];
    expect(prepareGraphqlArgs(args)).toEqual(args);
  });
});
