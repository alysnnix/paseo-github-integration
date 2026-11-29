import type { ProjectItem } from "../../shared/projects";
import { normalizeSearchText, parseSearchQuery, type SearchTerm } from "./search";

/** Everything about an item a typed word can be about, normalised once when the index is built. */
interface Haystack {
  title: string;
  repository: string;
  number: string;
  /** Who opened it and who it is assigned to, one entry each: `@login` means any of them. */
  people: string[];
  /** Labels and the milestone, one entry each. */
  tags: string[];
}

function normalised(values: readonly (string | null)[]): string[] {
  const out: string[] = [];
  for (const value of values) if (value !== null) out.push(normalizeSearchText(value));
  return out;
}

function haystackOf(item: ProjectItem): Haystack {
  return {
    title: normalizeSearchText(item.title),
    repository: normalizeSearchText(item.repository ?? ""),
    number: item.number === null ? "" : String(item.number),
    people: normalised([item.author, ...item.assignees]),
    tags: normalised([...item.labels.map((label) => label.name), item.milestone?.title ?? null]),
  };
}

/** Whether any one of `values` contains the word: each value on its own, so a word never matches across two of them. */
const anyContains = (values: readonly string[], word: string) => values.some((value) => value.includes(word));

function termMatches(term: SearchTerm, hay: Haystack): boolean {
  switch (term.field) {
    case "repository":
      return hay.repository.includes(term.value);
    // `#143` is issue 143, not 1430: a number the user typed with the sigil is exact.
    case "number":
      return hay.number === term.value;
    case "author":
      return anyContains(hay.people, term.value);
    case "any":
      return (
        hay.title.includes(term.value) ||
        hay.repository.includes(term.value) ||
        hay.number.includes(term.value) ||
        anyContains(hay.people, term.value) ||
        anyContains(hay.tags, term.value)
      );
  }
}

/** The items with their text normalised, built once per item list so a keystroke only compares. */
export interface SearchIndex {
  entries: readonly { item: ProjectItem; hay: Haystack }[];
}

export function buildSearchIndex(items: readonly ProjectItem[]): SearchIndex {
  return { entries: items.map((item) => ({ item, hay: haystackOf(item) })) };
}

/**
 * The items that satisfy every word in the box. A bare word looks at the
 * title, repository, number, people (author and assignees), labels and
 * milestone; `/repo`, `#123` and `@login` narrow to one of those (`#123` is
 * exact here, where the main board's is a substring match). Matching is
 * case-insensitive and ignores separators, and an empty or sigil-only box
 * keeps everything.
 */
export function searchIndex(index: SearchIndex, query: string): ProjectItem[] {
  const terms = parseSearchQuery(query);
  if (terms.length === 0) return index.entries.map((entry) => entry.item);
  return index.entries
    .filter((entry) => terms.every((term) => termMatches(term, entry.hay)))
    .map((entry) => entry.item);
}

/** `searchIndex` for a one-off search, where there is no index to keep. */
export function filterProjectItems(items: readonly ProjectItem[], query: string): ProjectItem[] {
  return searchIndex(buildSearchIndex(items), query);
}

/**
 * What an empty list says: the project has nothing, the search found nothing, or the view does. A
 * box holding only a sigil searches for nothing (it keeps everything), so it is not "a search".
 */
export function emptyMessage(projectItemCount: number, query: string): string {
  if (projectItemCount === 0) return "This project has no items.";
  return parseSearchQuery(query).length === 0 ? "Nothing in this view." : `No items match “${query.trim()}” in this view.`;
}
