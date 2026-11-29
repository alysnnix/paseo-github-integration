import { DEFAULT_PROJECT_ITEM_CAP } from "../../shared/project-limits";

/**
 * The daemon's cache key for one project load. The default cap keeps the key
 * it always had (`owner`, NUL, `number`), so entries written before the cap
 * existed are still found; any other cap is its own entry, because a load of
 * 2000 items is not the answer to a load of 1000.
 */
export function projectCacheKey(owner: string, number: number, cap: number): string {
  const base = `${owner}\u0000${number}`;
  return cap === DEFAULT_PROJECT_ITEM_CAP ? base : `${base}\u0000${cap}`;
}
