import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { StyleSheet } from "react-native";

/** A column's width on a wide window: room for a title of two lines and a few chips. */
export const COLUMN_WIDTH = 280;
/** The space between columns, in the header row and in every lane. */
export const COLUMN_GAP = 12;

/**
 * The kanban's own styles: the sideways-scrolling board, its column headers,
 * the cells and the cards. Kept apart from `projects.styles` (already the
 * largest file here). Every colour comes from the theme; GitHub's option
 * colours are names (GRAY, YELLOW…) and would need hex values the theme does
 * not have, so a column carries no colour.
 */
export function buildKanbanStyles(theme: PluginSurfaceProps["theme"], compact: boolean) {
  const { colors } = theme;
  return StyleSheet.create({
    root: { flex: 1 },
    notices: { paddingHorizontal: compact ? 12 : 20, paddingTop: 10 },
    hscroll: { flex: 1 },
    hcontent: { flexGrow: 1, paddingHorizontal: compact ? 12 : 20 },
    // Its width is set inline (columns x width). Not `flex: 1`: in the scroller's row that sets the
    // flex-basis to 0 and the width is then ignored, so columns past the window cannot be scrolled to.
    board: { flexGrow: 0, flexShrink: 0 },
    headerRow: { flexDirection: "row", gap: COLUMN_GAP, paddingVertical: 8 },
    columnHeader: { width: COLUMN_WIDTH, flexDirection: "row", alignItems: "center", gap: 6 },
    columnTitle: {
      color: colors.foregroundMuted,
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      flexShrink: 1,
    },
    columnCount: { color: colors.foregroundMuted, fontSize: 12 },
    lane: { paddingBottom: 10 },
    cellRow: { flexDirection: "row", gap: COLUMN_GAP, alignItems: "flex-start" },
    cell: {
      width: COLUMN_WIDTH,
      minHeight: 40,
      gap: 6,
      padding: 6,
      borderRadius: 8,
      backgroundColor: colors.surface1,
    },
    card: {
      gap: 6,
      padding: 8,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface0,
    },
    cardSelected: { borderColor: colors.accent },
    cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
    cardNumber: { color: colors.foregroundMuted, fontSize: 12 },
    cardTitle: { color: colors.foreground, fontSize: 13, flex: 1 },
    cardMeta: { color: colors.foregroundMuted, fontSize: 12 },
    cardLabels: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
    showMore: { alignItems: "center", paddingVertical: 6 },
    showMoreLabel: { color: colors.accent, fontSize: 12, fontWeight: "600" },
  });
}

export type KanbanStyles = ReturnType<typeof buildKanbanStyles>;
