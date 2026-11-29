import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { columnsInView, selectView, viewItemCount, viewUrl } from "../lib/project-views";
import { ProjectItemList } from "./project-item-list";
import { ProjectViewNotice } from "./project-view-notice";
import { ProjectViewTabs } from "./project-view-tabs";
import type { ProjectsStyles } from "./projects.styles";
import { useProjectQuery } from "./use-project-query";

/**
 * One project rendered as its own board: its saved views as tabs (each runs
 * the view's own filter, applied by GitHub), and under the selected one the
 * items grouped by Status. Pages through every item (up to the server's cap,
 * said so when it bites) and keeps the answer in the query cache, so
 * reopening a project is instant until Refresh or `STALE_AFTER_MS`. Grouping
 * and sorting are not the view's own yet; a view only chooses which items.
 */
export function ProjectBoardView({
  theme,
  styles,
  owner,
  number,
  onOpenUrl,
  onClose,
}: {
  theme: PluginSurfaceProps["theme"];
  styles: ProjectsStyles;
  owner: string;
  number: number;
  onOpenUrl: (url: string) => void;
  onClose: () => void;
}) {
  const { project: detail, loading: detailLoading, refreshing, error: detailError, refresh } =
    useProjectQuery(owner, number);

  // The picked view's id. `selectView` resolves it on every render, so a view
  // that vanished after Refresh falls back to the first instead of to nothing.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const views = detail?.views ?? [];
  const view = selectView(views, selectedId);

  const columns = useMemo(
    () => (detail === null ? [] : columnsInView(detail.columns, view).filter((c) => c.items.length > 0)),
    [detail, view],
  );
  const counts = useMemo(() => {
    const byView = new Map<string, number>();
    if (detail !== null) {
      for (const each of detail.views) byView.set(each.id, viewItemCount(detail.columns, each));
    }
    return byView;
  }, [detail]);

  const shownTotal = useMemo(
    () => (detail === null ? 0 : detail.columns.reduce((sum, column) => sum + column.items.length, 0)),
    [detail],
  );
  const empty = columns.length === 0;
  const githubUrl =
    detail === null || detail.url === ""
      ? ""
      : view !== null
        ? viewUrl(detail.url, view.number)
        : detail.url;

  return (
    <View style={styles.screen}>
      <View style={styles.detailHeader}>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.iconButton}>
          <Icon name="ChevronLeft" size={18} color={theme.colors.foreground} />
        </Pressable>
        <Text style={styles.detailTitle} numberOfLines={1}>
          {detail !== null && detail.title !== "" ? detail.title : "Project"}
        </Text>
        <View style={styles.headerSpacer} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh project"
          disabled={refreshing}
          style={styles.iconButton}
          onPress={() => void refresh()}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={theme.colors.accent} />
          ) : (
            <Icon name="RefreshCw" size={16} color={theme.colors.foreground} />
          )}
        </Pressable>
        {githubUrl !== "" ? (
          <Pressable
            accessibilityRole="button"
            style={styles.button}
            onPress={() => onOpenUrl(githubUrl)}
          >
            <Text style={styles.buttonLabel}>Open on GitHub</Text>
          </Pressable>
        ) : null}
      </View>
      {detailLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      ) : detailError !== null ? (
        <View style={styles.centered}>
          <Text style={styles.danger}>{detailError}</Text>
        </View>
      ) : (
        <>
          <ProjectViewTabs
            styles={styles}
            views={views}
            counts={counts}
            selectedId={view === null ? null : view.id}
            onSelect={setSelectedId}
          />
          <ScrollView contentContainerStyle={styles.boardBody}>
            <ProjectViewNotice
              styles={styles}
              view={view}
              viewsError={detail === null ? null : detail.viewsError}
              truncatedNote={
                detail !== null && detail.truncated
                  ? `Showing ${shownTotal} of ${detail.totalCount} items.`
                  : null
              }
              onOpenOnGitHub={() => githubUrl !== "" && onOpenUrl(githubUrl)}
            />
            {empty ? (
              <Text style={styles.emptyText}>
                {shownTotal === 0 ? "This project has no items." : "Nothing in this view."}
              </Text>
            ) : (
              <ProjectItemList theme={theme} styles={styles} columns={columns} onOpenUrl={onOpenUrl} />
            )}
          </ScrollView>
        </>
      )}
    </View>
  );
}
