import type { z } from "zod";
import type { loadProject } from "../../shared/projects";
import { ghGraphqlRaw, nodesOf } from "../github/graphql";
import { Cache } from "../cache/cache";
import { collectPages, type Page } from "./paginate";
import { groupProjectItems, statusOptionNamesOf, type GhProjectV2Node } from "./project-items";
import { PROJECT_PAGE_QUERY, projectNodeOf } from "./project-query";
import { loadProjectViews } from "./project-views";

const PROJECT_TTL_MS = 5 * 60_000;

type LoadProjectResult = z.input<typeof loadProject.output>;

/**
 * Named `project-v2` because the answer grew `views` and every item grew an
 * `itemId`: an entry the old `project` cache wrote has neither, and serving it
 * would show every filtered tab empty until it aged out.
 */
const projectCache = new Cache<LoadProjectResult>("project-v2");

/** One `gh` call: the project's header fields and one page of its items. */
async function fetchProjectPage(
  owner: string,
  number: number,
  cursor: string | null,
): Promise<{ project: GhProjectV2Node; page: Page<unknown> }> {
  const args = [
    "api",
    "graphql",
    "-f",
    `query=${PROJECT_PAGE_QUERY}`,
    "-f",
    `owner=${owner}`,
    "-F",
    `number=${number}`,
  ];
  if (cursor !== null) args.push("-f", `after=${cursor}`);
  const { node: project } = projectNodeOf(await ghGraphqlRaw(args), owner, number);

  const items = project.items;
  const endCursor = items?.pageInfo?.endCursor;
  return {
    project,
    page: {
      nodes: nodesOf(items),
      hasNextPage: items?.pageInfo?.hasNextPage === true,
      endCursor: typeof endCursor === "string" ? endCursor : null,
      totalCount: typeof items?.totalCount === "number" ? items.totalCount : 0,
    },
  };
}

export async function loadProjectHandler({
  owner,
  number,
  force,
}: z.output<typeof loadProject.input>): Promise<LoadProjectResult> {
  const key = `${owner}\u0000${number}`;
  // A walk that lost a page, or a view whose filter could not run, returns what
  // it has, but must not be served again for the next five minutes as if it
  // were the whole project.
  let partial = false;
  return projectCache.get(
    key,
    PROJECT_TTL_MS,
    async () => {
      let header: GhProjectV2Node | null = null;
      // The views and their filters do not depend on the item pages, so they
      // run beside them rather than after.
      const [collected, views] = await Promise.all([
        collectPages<unknown>(async (cursor) => {
          const { project, page } = await fetchProjectPage(owner, number, cursor);
          header ??= project;
          return page;
        }),
        loadProjectViews(owner, number),
      ]);
      partial = collected.interrupted || views.interrupted;
      const project: GhProjectV2Node = header ?? {};

      return {
        title: typeof project.title === "string" ? project.title : "",
        url: typeof project.url === "string" ? project.url : "",
        totalCount: collected.totalCount,
        truncated: collected.truncated,
        columns: groupProjectItems(statusOptionNamesOf(project.field), collected.nodes),
        views: views.views,
        viewsError: views.error,
      };
    },
    { force, shouldCache: () => !partial },
  );
}
