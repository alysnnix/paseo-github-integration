/**
 * What the Projects tab remembers between visits, in its own settings document.
 *
 * It is separate from `display` on purpose. Zod drops keys an object does not
 * know, so an older client that saves `display` (the panel width, say) would
 * silently erase keys a newer build added to it, and raising its `version`
 * would make older clients read it as invalid. An older build never registers
 * this document, so it cannot touch it.
 */
import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

/** How many projects keep a remembered entry; the least recently seen are forgotten past this. */
export const MAX_REMEMBERED_PROJECTS = 50;

/** One project's remembered state. */
export const ProjectMemorySchema = z.object({
  /** The order the user gave the view tabs, as view ids; empty means GitHub's order. */
  viewOrder: z.array(z.string()).default([]),
  /** The tab the project was left on. */
  lastViewId: z.string().nullable().default(null),
  /** When it was last opened, to know which entries to forget. ISO, set by the caller. */
  seenAt: z.string().default(""),
});

export const ProjectSettingsSchema = z.object({
  /** The project the Projects tab was left on, or null when it was left on the list. */
  lastProject: z.object({ owner: z.string(), number: z.number().int() }).nullable().default(null),
  byProject: z.record(z.string(), ProjectMemorySchema).default({}),
});

export type ProjectSettings = z.output<typeof ProjectSettingsSchema>;
export type ProjectMemory = z.output<typeof ProjectMemorySchema>;

export const projectSettings = defineSettings({
  id: "projects",
  scope: "host",
  version: 1,
  schema: ProjectSettingsSchema,
});

/** The record key of a project: its owner and number, as written on GitHub. */
export function projectKey(owner: string, number: number): string {
  return `${owner}/${number}`;
}

/** What a project nobody has opened has. One shared value, never mutated, so reading it twice is the same object. */
const NOTHING_REMEMBERED: ProjectMemory = { viewOrder: [], lastViewId: null, seenAt: "" };

/** The remembered state of one project, or an empty one. */
export function memoryOf(settings: ProjectSettings, owner: string, number: number): ProjectMemory {
  return settings.byProject[projectKey(owner, number)] ?? NOTHING_REMEMBERED;
}

/** Keeps the `max` most recently seen entries; an entry with no `seenAt` is the oldest. */
export function pruneProjects(
  byProject: Readonly<Record<string, ProjectMemory>>,
  max: number = MAX_REMEMBERED_PROJECTS,
): Record<string, ProjectMemory> {
  const entries = Object.entries(byProject);
  if (entries.length <= max) return { ...byProject };
  entries.sort(([, a], [, b]) => b.seenAt.localeCompare(a.seenAt));
  return Object.fromEntries(entries.slice(0, max));
}

/** Records one project's state, stamping it seen `now`, and forgets the oldest past the cap. */
function withMemory(
  settings: ProjectSettings,
  owner: string,
  number: number,
  now: string,
  change: Partial<ProjectMemory>,
): ProjectSettings {
  const key = projectKey(owner, number);
  const next = { ...memoryOf(settings, owner, number), ...change, seenAt: now };
  return { ...settings, byProject: pruneProjects({ ...settings.byProject, [key]: next }) };
}

/** The Projects tab was left on this project. */
export function rememberProject(settings: ProjectSettings, owner: string, number: number, now: string): ProjectSettings {
  return { ...withMemory(settings, owner, number, now, {}), lastProject: { owner, number } };
}

/** The Projects tab was left on the list, so there is no project to reopen. */
export function forgetLastProject(settings: ProjectSettings): ProjectSettings {
  return { ...settings, lastProject: null };
}

/** The project was left on this tab. */
export function rememberView(
  settings: ProjectSettings,
  owner: string,
  number: number,
  viewId: string,
  now: string,
): ProjectSettings {
  return withMemory(settings, owner, number, now, { lastViewId: viewId });
}

/** The user ordered the view tabs; an empty order goes back to GitHub's. */
export function rememberViewOrder(
  settings: ProjectSettings,
  owner: string,
  number: number,
  order: readonly string[],
  now: string,
): ProjectSettings {
  return withMemory(settings, owner, number, now, { viewOrder: [...order] });
}
