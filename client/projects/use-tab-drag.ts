import { useCallback, useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, PanResponder, type PanResponderInstance, Platform } from "react-native";

import { dropIndex, liveShifts } from "../lib/tab-order";
import { trackPointerOnDocument } from "../web";

/**
 * Dragging a view tab to a new place, by a small grip on the tab. The tab
 * follows the pointer; the tabs it passes slide aside to open the gap, so the
 * new order is visible while dragging, and on release it lands where the gap is.
 *
 * The grip, not the tab, is the drag surface. A tab is itself a pressable
 * button inside a scrolling row, and a gesture negotiated against those never
 * started; a handle that claims the gesture the moment it is touched is how
 * the panel's resize handle works, and the gesture then refuses to be taken
 * over.
 *
 * One source drives the position. On the web it is the document-level tracker
 * (it follows the pointer past the row and the window); the responder's own
 * moves are ignored there, because two sources that disagree by a pixel make
 * the tab twitch. Native has no such tracker and uses the responder alone.
 */
export function useTabDrag(
  ids: readonly string[],
  enabled: boolean,
  onDrop: (id: string, to: number) => void,
): {
  dragId: string | null;
  /** How far to move a tab sideways right now: the pointer's distance for the dragged one, the gap-making slide for the rest. */
  offsetFor: (id: string) => number;
  panHandlersFor: (id: string) => PanResponderInstance["panHandlers"];
  onLayoutFor: (id: string) => (event: LayoutChangeEvent) => void;
} {
  const layouts = useRef(new Map<string, { x: number; width: number }>());
  const live = useRef({ ids, enabled, onDrop });
  live.current = { ids, enabled, onDrop };
  const [drag, setDrag] = useState<{ id: string; dx: number } | null>(null);
  const lastDx = useRef(0);
  const stopTracking = useRef<() => void>(() => {});
  // A drag is over exactly once. The document tracker's stop function calls `onEnd`, and the
  // responder's release can follow a pointer-up: without this, a drop would run twice (two saves of
  // the order against one revision, the second refused).
  const active = useRef(false);
  const responders = useRef(new Map<string, PanResponderInstance>());
  const web = Platform.OS === "web";

  /** Where the tab would land among the others if let go after moving `dx`. */
  const targetFor = useCallback((id: string, dx: number): number | null => {
    const own = layouts.current.get(id);
    if (own === undefined) return null;
    const centres = live.current.ids
      .filter((each) => each !== id)
      .map((each) => {
        const box = layouts.current.get(each);
        return box === undefined ? 0 : box.x + box.width / 2;
      });
    return dropIndex(centres, own.x + own.width / 2 + dx);
  }, []);

  const finish = useCallback(
    (id: string) => {
      if (!active.current) return;
      active.current = false;
      const stop = stopTracking.current;
      stopTracking.current = () => {};
      stop();
      setDrag(null);
      const to = targetFor(id, lastDx.current);
      if (to !== null) live.current.onDrop(id, to);
    },
    [targetFor],
  );

  const panHandlersFor = useCallback(
    (id: string) => {
      let responder = responders.current.get(id);
      if (responder === undefined) {
        responder = PanResponder.create({
          onStartShouldSetPanResponder: () => live.current.enabled,
          onMoveShouldSetPanResponder: () => live.current.enabled,
          onPanResponderTerminationRequest: () => false,
          onShouldBlockNativeResponder: () => true,
          onPanResponderGrant: (event, gesture) => {
            active.current = true;
            const origin = event.nativeEvent.pageX - gesture.dx;
            lastDx.current = gesture.dx;
            setDrag({ id, dx: gesture.dx });
            stopTracking.current = trackPointerOnDocument(
              (clientX) => {
                lastDx.current = clientX - origin;
                setDrag({ id, dx: lastDx.current });
              },
              () => finish(id),
              "grabbing",
            );
          },
          onPanResponderMove: (_event, gesture) => {
            if (web) return;
            lastDx.current = gesture.dx;
            setDrag({ id, dx: gesture.dx });
          },
          onPanResponderRelease: () => finish(id),
          onPanResponderTerminate: () => finish(id),
        });
        responders.current.set(id, responder);
      }
      return responder.panHandlers;
    },
    [finish, web],
  );

  // If the tabs go away mid-drag (the project closes, a refresh errors), release the document
  // listeners and the grabbing cursor, and drop nothing.
  useEffect(
    () => () => {
      active.current = false;
      stopTracking.current();
    },
    [],
  );

  const onLayoutFor = useCallback(
    (id: string) => (event: LayoutChangeEvent) => {
      const { x, width } = event.nativeEvent.layout;
      layouts.current.set(id, { x, width });
    },
    [],
  );

  // The gap the others slide by: the dragged tab's width plus the space between tabs.
  const shifts = (() => {
    if (drag === null) return null;
    const own = layouts.current.get(drag.id);
    const to = targetFor(drag.id, drag.dx);
    if (own === undefined || to === null) return null;
    const [first, second] = ids.map((each) => layouts.current.get(each));
    const gap = first !== undefined && second !== undefined ? Math.max(0, second.x - (first.x + first.width)) : 0;
    return liveShifts(ids, drag.id, to, own.width + gap);
  })();

  const offsetFor = (id: string): number => {
    if (drag === null) return 0;
    return id === drag.id ? drag.dx : (shifts?.get(id) ?? 0);
  };

  return { dragId: drag === null ? null : drag.id, offsetFor, panHandlersFor, onLayoutFor };
}
