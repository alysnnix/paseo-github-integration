import { Pressable, ScrollView, Text, View } from "react-native";

import type { ProjectView } from "../../shared/projects";
import type { ProjectsStyles } from "./projects.styles";

/**
 * A project's saved views as a row of chips, in GitHub's own order, each with
 * how many items it shows. Hidden for a project with one view (or none): a
 * single chip is a label for the only thing there is. The row scrolls
 * sideways, so a project with many views works on a phone as on a desktop.
 */
export function ProjectViewTabs({
  styles,
  views,
  counts,
  selectedId,
  onSelect,
}: {
  styles: ProjectsStyles;
  views: readonly ProjectView[];
  /** Items shown per view id. */
  counts: ReadonlyMap<string, number>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (views.length < 2) return null;
  return (
    <View style={styles.tabBar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabRow}
        accessibilityRole="tablist"
      >
        {views.map((view) => {
          const selected = view.id === selectedId;
          const count = counts.get(view.id) ?? 0;
          return (
            <Pressable
              key={view.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${view.name}, ${count} items${view.filter.trim() !== "" ? ", filtered" : ""}`}
              style={[styles.tab, selected ? styles.tabActive : null]}
              onPress={() => onSelect(view.id)}
            >
              <Text style={selected ? styles.tabLabelActive : styles.tabLabel} numberOfLines={1}>
                {view.name}
              </Text>
              <Text style={styles.tabCount}>{count}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
