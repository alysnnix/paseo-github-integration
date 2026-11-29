/**
 * How many items one project load fetches unless the user asks for more. A
 * project of a few hundred cards is common; one past this is rare enough that
 * the default stays bounded for everyone and the rest is an explicit choice.
 */
export const DEFAULT_PROJECT_ITEM_CAP = 1000;
/** How many more each "Load more" asks for. */
export const PROJECT_ITEMS_STEP = 1000;
/**
 * The most a project load will fetch. The answer is held in memory on both
 * sides (about a kilobyte an item) and fetched a page at a time, a second or
 * so each, so a ceiling keeps one project from being a minute of work.
 */
export const PROJECT_ITEMS_CEILING = 5000;

/** The cap a "Load more" moves to from `cap`, never past the ceiling. */
export function nextProjectCap(cap: number): number {
  return Math.min(PROJECT_ITEMS_CEILING, cap + PROJECT_ITEMS_STEP);
}
