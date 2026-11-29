import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/react-native";
import { Pressable, Text, View } from "react-native";

import type { ProjectItem } from "../../shared/projects";
import type { ProjectColumn } from "../lib/project-views";
import type { ProjectsStyles } from "./projects.styles";

type ThemeColors = PluginSurfaceProps["theme"]["colors"];

/**
 * One item's leading glyph and colour, by what it is and where it stands.
 * `merged` borrows the accent colour rather than inventing a purple the theme
 * does not expose: the six status/accent tokens are what a plugin gets.
 */
function itemGlyph(item: ProjectItem, colors: ThemeColors): { name: string; color: string } {
  if (item.kind === "draft") return { name: "FileText", color: colors.foregroundMuted };
  if (item.kind === "pull-request") {
    if (item.state === "merged") return { name: "GitMerge", color: colors.accent };
    if (item.state === "closed") return { name: "GitPullRequestClosed", color: colors.statusDanger };
    if (item.state === "draft") return { name: "GitPullRequestDraft", color: colors.foregroundMuted };
    return { name: "GitPullRequest", color: colors.statusSuccess };
  }
  if (item.state === "closed") return { name: "CircleSlash", color: colors.statusDanger };
  return { name: "CircleDot", color: colors.statusSuccess };
}

/** The items grouped by their Status column, one titled group each. */
export function ProjectItemList({
  theme,
  styles,
  columns,
  onOpenUrl,
}: {
  theme: PluginSurfaceProps["theme"];
  styles: ProjectsStyles;
  columns: readonly ProjectColumn[];
  onOpenUrl: (url: string) => void;
}) {
  return (
    <>
      {columns.map((column) => (
        <View key={column.name === "" ? "\0no-status" : column.name} style={styles.group}>
          <Text style={styles.groupTitle}>{column.name === "" ? "No status" : column.name}</Text>
          {column.items.map((item, index) => {
            const glyph = itemGlyph(item, theme.colors);
            const url = item.url;
            return (
              <Pressable
                key={item.itemId}
                style={index > 0 ? [styles.itemRow, styles.itemRowSpaced] : styles.itemRow}
                accessibilityRole={url !== null ? "link" : "text"}
                disabled={url === null}
                onPress={url !== null ? () => onOpenUrl(url) : undefined}
              >
                <Icon name={glyph.name} size={16} color={glyph.color} />
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                {item.repository !== null && item.number !== null ? (
                  <Text style={styles.itemMeta}>
                    {item.repository}#{item.number}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </>
  );
}
