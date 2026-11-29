import { useSettings } from "@getpaseo/plugin/client";
import { useCallback, useRef } from "react";

import {
  forgetLastProject,
  memoryOf,
  type ProjectSettings,
  projectSettings,
  rememberProject,
  rememberView,
  rememberViewOrder,
} from "../../shared/project-settings";

/** A stable empty order, so a project with none saved does not look changed on every render. */
const NO_ORDER: readonly string[] = [];

/**
 * What the Projects tab remembers, as functions. Reading waits for the
 * document (`ready`).
 *
 * Writing saves the whole updated document against the revision the host
 * shows. Two writes in quick succession (open a project, then pick a tab; or
 * Move left twice) would both read the same revision and the second would be
 * refused, so they are queued: each runs after the last has finished and the
 * host has had a tick to publish its new revision, applies its change to the
 * values shown *then*, and retries once if it is still refused (another client
 * got in first). A write that still fails is dropped with a warning, because
 * what is remembered is a convenience and the screen already shows the user's
 * choice.
 */
export function useProjectMemory(): {
  ready: boolean;
  lastProject: { owner: string; number: number } | null;
  viewIdFor: (owner: string, number: number) => string | null;
  viewOrderFor: (owner: string, number: number) => readonly string[];
  rememberOrder: (owner: string, number: number, order: readonly string[]) => void;
  remember: (owner: string, number: number) => void;
  forget: () => void;
  rememberTab: (owner: string, number: number, viewId: string) => void;
} {
  const doc = useSettings(projectSettings);
  const values = doc.status === "ready" ? doc.values : null;
  // The latest document, for a queued write to read when its turn comes rather than when it was asked.
  const latest = useRef(doc);
  latest.current = doc;
  const queue = useRef<Promise<void>>(Promise.resolve());

  const save = useCallback((change: (current: ProjectSettings) => ProjectSettings) => {
    const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    const attempt = async (): Promise<boolean> => {
      const current = latest.current;
      return current.status === "ready" ? current.save(change(current.values), current.revision) : false;
    };
    queue.current = queue.current.then(async () => {
      let saved = await attempt();
      if (!saved) {
        await tick();
        saved = await attempt();
      }
      if (!saved) console.warn("[github-board] could not save what the Projects tab remembers");
      await tick();
    });
  }, []);
  const now = () => new Date().toISOString();

  return {
    ready: values !== null,
    lastProject: values === null ? null : values.lastProject,
    viewIdFor: (owner, number) => (values === null ? null : memoryOf(values, owner, number).lastViewId),
    viewOrderFor: (owner, number) => (values === null ? NO_ORDER : memoryOf(values, owner, number).viewOrder),
    rememberOrder: (owner, number, order) =>
      save((current) => rememberViewOrder(current, owner, number, order, now())),
    remember: (owner, number) => save((current) => rememberProject(current, owner, number, now())),
    forget: () => save(forgetLastProject),
    rememberTab: (owner, number, viewId) => save((current) => rememberView(current, owner, number, viewId, now())),
  };
}
