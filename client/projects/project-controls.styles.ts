import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { StyleSheet } from "react-native";

/**
 * The controls row above a project's list: the search box today, and the
 * group and sort overrides beside it. Kept apart from `projects.styles`, which
 * is already the largest file in this folder. Colours come from the theme only.
 */
export function buildControlsStyles(theme: PluginSurfaceProps["theme"], compact: boolean) {
  const { colors } = theme;
  return StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
      paddingHorizontal: compact ? 12 : 20,
      paddingVertical: compact ? 8 : 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      // A menu opened from here drops over the list below it.
      zIndex: 10,
    },
    searchWrap: { flex: 1, minWidth: compact ? 160 : 240, flexDirection: "row", alignItems: "center" },
    searchInput: {
      flex: 1,
      minHeight: compact ? 36 : 30,
      paddingHorizontal: 10,
      paddingRight: 32,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface1,
      color: colors.foreground,
      fontSize: 13,
    },
    // The tab row beside its Reorder menu. Above the controls row, so the menu drops over the list.
    tabBarRow: {
      flexDirection: "row",
      alignItems: "center",
      zIndex: 30,
      paddingRight: compact ? 12 : 20,
    },
    tabScroll: { flex: 1 },
    tabDragging: { opacity: 0.85, zIndex: 40 },
    menuAnchor: { position: "relative" },
    menuButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      minHeight: compact ? 36 : 30,
      paddingHorizontal: 10,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
    },
    // Set to something other than the saved view: outlined, so it is clear it is local.
    menuButtonModified: { borderColor: colors.accent },
    menuButtonLabel: { color: colors.foreground, fontSize: 13 },
    menu: {
      position: "absolute",
      top: "100%",
      marginTop: 4,
      minWidth: compact ? 240 : 200,
      // Never wider than a phone: a long label ellipsizes instead of running off the screen.
      maxWidth: 300,
      maxHeight: compact ? 360 : 300,
      backgroundColor: colors.surface0,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      overflow: "hidden",
      zIndex: 20,
    },
    // Which edge the list hangs from. Set one of these, never both: an undefined style
    // value does not override an earlier one on the web renderer, so "left: undefined"
    // leaves the old left in place and the list runs off the right edge.
    menuLeft: { left: 0 },
    menuRight: { right: 0 },
    // The grip a tab is dragged by.
    tabGrip: { paddingRight: 2, paddingVertical: 2, marginLeft: -4, justifyContent: "center", alignItems: "center" },
    menuRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 10,
      paddingVertical: compact ? 10 : 6,
    },
    menuLabel: { flex: 1, color: colors.foreground, fontSize: compact ? 14 : 12 },
    menuTick: { color: colors.accent, fontSize: 12 },
    resetLabel: { color: colors.accent, fontSize: 12, fontWeight: "600" },
    clear: {
      position: "absolute",
      right: 4,
      width: 28,
      height: 28,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}

export type ControlsStyles = ReturnType<typeof buildControlsStyles>;
