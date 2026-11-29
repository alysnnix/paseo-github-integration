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
