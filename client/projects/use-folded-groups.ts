import { useCallback, useMemo, useState } from "react";

/**
 * Which groups the user folded, remembered per view so folding a group on one
 * tab does not fold the same-named group on another, and kept until the
 * project is closed (it is not persisted). `collapsed` is the folded keys of
 * the view being shown; `toggle` folds or unfolds one of its groups.
 */
export function useFoldedGroups(viewId: string): {
  collapsed: ReadonlySet<string>;
  toggle: (groupKey: string) => void;
} {
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const prefix = `${viewId}\0`;

  const collapsed = useMemo(() => {
    const keys = new Set<string>();
    for (const full of folded) if (full.startsWith(prefix)) keys.add(full.slice(prefix.length));
    return keys;
  }, [folded, prefix]);

  const toggle = useCallback(
    (groupKey: string) =>
      setFolded((current) => {
        const next = new Set(current);
        if (!next.delete(`${prefix}${groupKey}`)) next.add(`${prefix}${groupKey}`);
        return next;
      }),
    [prefix],
  );

  return { collapsed, toggle };
}
