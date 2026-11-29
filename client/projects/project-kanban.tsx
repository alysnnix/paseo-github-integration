import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import type { ReactElement } from "react";
import { useState } from "react";
import { FlatList, ScrollView, Text, View } from "react-native";

import type { ProjectField } from "../../shared/projects";
import { type Board, CARDS_PER_CELL } from "../lib/project-board";
import { BoardCell } from "./project-board-card";
import { ProjectGroupHeader } from "./project-group-header";
import { COLUMN_GAP, COLUMN_WIDTH, type KanbanStyles } from "./project-kanban.styles";
import type { ProjectsStyles } from "./projects.styles";

/** Lanes drawn before the first scroll; the lane list is virtualised past that. */
const INITIAL_LANES = 4;

/**
 * A board view on a wide window: the columns side by side in one horizontal
 * scroller, so they stay lined up across every lane, with the column headers
 * on top and the swimlanes as a virtualised list under them. A lane folds
 * through its header. A cell shows its first cards and grows by
 * `CARDS_PER_CELL` per press, instead of virtualising inside every cell. The
 * notices sit above the scroller, so they do not scroll sideways.
 */
export function ProjectKanban({
  theme,
  styles,
  kanban,
  board,
  cardFields,
  showRepository,
  collapsed,
  notice,
  onToggle,
  onOpenUrl,
}: {
  theme: PluginSurfaceProps["theme"];
  styles: ProjectsStyles;
  kanban: KanbanStyles;
  board: Board;
  cardFields: readonly ProjectField[];
  showRepository: boolean;
  collapsed: ReadonlySet<string>;
  notice: ReactElement | null;
  onToggle: (laneKey: string) => void;
  onOpenUrl: (url: string) => void;
}) {
  // How many extra cards each cell has been asked for, by lane and column. The
  // body is mounted per view, so this starts over when the tab changes.
  const [more, setMore] = useState<ReadonlyMap<string, number>>(new Map());
  const width = board.columns.length * COLUMN_WIDTH + Math.max(0, board.columns.length - 1) * COLUMN_GAP;

  return (
    <View style={kanban.root}>
      <View style={kanban.notices}>{notice}</View>
      <ScrollView horizontal style={kanban.hscroll} contentContainerStyle={kanban.hcontent}>
        <View style={[kanban.board, { width }]}>
          <View style={kanban.headerRow}>
            {board.columns.map((column) => (
              <View
                key={column.key}
                style={kanban.columnHeader}
                accessibilityRole="header"
                accessibilityLabel={`${column.label}, ${column.total} items`}
              >
                <Text style={kanban.columnTitle} numberOfLines={1}>
                  {column.label}
                </Text>
                <Text style={kanban.columnCount}>{column.total}</Text>
              </View>
            ))}
          </View>
          <FlatList
            data={board.lanes}
            keyExtractor={(lane) => lane.key}
            initialNumToRender={INITIAL_LANES}
            renderItem={({ item: lane }) => (
              <View style={kanban.lane}>
                {lane.label === "" ? null : (
                  <ProjectGroupHeader
                    styles={styles}
                    color={theme.colors.foregroundMuted}
                    label={lane.label}
                    count={lane.count}
                    collapsed={collapsed.has(lane.key)}
                    onToggle={() => onToggle(lane.key)}
                  />
                )}
                {collapsed.has(lane.key) ? null : (
                  <View style={kanban.cellRow}>
                    {lane.cells.map((cell, at) => {
                      const column = board.columns[at];
                      const cellKey = `${lane.key}\0${column?.key ?? at}`;
                      return (
                        <BoardCell
                          key={cellKey}
                          theme={theme}
                          styles={styles}
                          kanban={kanban}
                          cell={cell}
                          columnLabel={column?.label ?? ""}
                          laneLabel={lane.label}
                          extra={more.get(cellKey) ?? 0}
                          fields={cardFields}
                          showRepository={showRepository}
                          onShowMore={() =>
                            setMore((current) => new Map(current).set(cellKey, (current.get(cellKey) ?? 0) + CARDS_PER_CELL))
                          }
                          onOpenUrl={onOpenUrl}
                        />
                      );
                    })}
                  </View>
                )}
              </View>
            )}
          />
        </View>
      </ScrollView>
    </View>
  );
}
