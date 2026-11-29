/**
 * The Projects tab: GitHub Projects (v2) rendered as their own view rather than
 * folded into the four-column board, because a project is not one of the
 * viewer's relationships to an item — it is a container an item can sit in,
 * several at once, including drafts that are not issues at all. See
 * `shared/board.ts` for `listProjects` and `shared/projects.ts` for `loadProject`.
 */
import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import type { JSX } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ProjectBoardView } from "./project-board-view";
import { ProjectsListView } from "./projects-list-view";
import { buildProjectsStyles } from "./projects.styles";
import { useProjectMemory } from "./use-project-memory";

/** Which project's own board is open, or `null` for the list. */
interface ProjectTarget {
  owner: string;
  number: number;
}

/**
 * Swaps between the two pieces the Projects tab is made of: the list
 * (`ProjectsListView`) and, once a project is picked, its own board
 * (`ProjectBoardView`). This component owns only that choice and the one
 * stylesheet both pieces share; everything else — the list's fetch, the
 * board's fetch, the "needs read:project" empty state — belongs to whichever
 * of the two is showing.
 */
export function ProjectsView(props: {
  theme: PluginSurfaceProps["theme"];
  layout: PluginSurfaceProps["layout"];
  login: string;
  owners: readonly string[];
  onOpenUrl: (url: string) => void;
}): JSX.Element {
  const { theme, layout, login, owners, onOpenUrl } = props;
  const styles = useMemo(() => buildProjectsStyles(theme, layout), [theme, layout]);
  const [target, setTarget] = useState<ProjectTarget | null>(null);
  const memory = useProjectMemory();

  // Reopen the project the tab was left on, once, when what it remembers has
  // loaded. A project the user has already picked in the meantime wins.
  const restored = useRef(false);
  const { ready, lastProject } = memory;
  useEffect(() => {
    if (restored.current || !ready) return;
    restored.current = true;
    if (lastProject !== null) setTarget((current) => current ?? lastProject);
  }, [ready, lastProject]);

  if (target !== null) {
    return (
      <ProjectBoardView
        theme={theme}
        styles={styles}
        compact={layout.compact}
        owner={target.owner}
        number={target.number}
        initialViewId={memory.viewIdFor(target.owner, target.number)}
        savedOrder={memory.viewOrderFor(target.owner, target.number)}
        onOrderChange={(order) => memory.rememberOrder(target.owner, target.number, order)}
        onViewChange={(viewId) => memory.rememberTab(target.owner, target.number, viewId)}
        onOpenUrl={onOpenUrl}
        onClose={() => {
          setTarget(null);
          memory.forget();
        }}
      />
    );
  }

  return (
    <ProjectsListView
      theme={theme}
      styles={styles}
      login={login}
      owners={owners}
      onOpenProject={(owner, number) => {
        setTarget({ owner, number });
        memory.remember(owner, number);
      }}
    />
  );
}
