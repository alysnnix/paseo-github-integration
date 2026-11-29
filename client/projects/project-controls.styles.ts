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
      left: 0,
      marginTop: 4,
      minWidth: compact ? 240 : 200,
      maxHeight: compact ? 360 : 300,
      backgroundColor: colors.surface0,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      overflow: "hidden",
      zIndex: 20,
    },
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
