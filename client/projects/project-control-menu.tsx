import { Pressable, ScrollView, Text, View } from "react-native";

import type { ControlsStyles } from "./project-controls.styles";

/** One choice in a control menu. */
export interface MenuOption {
  id: string;
  label: string;
}

/**
 * A dropdown button: what it is set to, and a list under it when open. The
 * button is outlined when `modified`, so a view that no longer matches the
 * saved one looks different. Built like the Issues board's sort menu, and for
 * the same reason a tick marks the choice rather than a radio, which a phone
 * draws poorly.
 */
export function ProjectControlMenu({
  controls,
  label,
  accessibilityLabel,
  modified,
  open,
  options,
  selectedId,
  alignRight,
  onToggle,
  onSelect,
}: {
  controls: ControlsStyles;
  label: string;
  accessibilityLabel: string;
  modified: boolean;
  open: boolean;
  options: readonly MenuOption[];
  selectedId: string;
  /** Open the list towards the left, for a menu at the right edge of its row. */
  alignRight?: boolean | undefined;
  onToggle: () => void;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={controls.menuAnchor}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: open }}
        style={[controls.menuButton, modified ? controls.menuButtonModified : null]}
        onPress={onToggle}
      >
        <Text style={controls.menuButtonLabel} numberOfLines={1}>
          {label} ▾
        </Text>
      </Pressable>
      {open ? (
        <View style={[controls.menu, alignRight === true ? controls.menuRight : controls.menuLeft]}>
          <ScrollView>
            {options.map((option) => {
              const selected = option.id === selectedId;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={controls.menuRow}
                  onPress={() => onSelect(option.id)}
                >
                  <Text style={controls.menuLabel} numberOfLines={1}>
                    {option.label}
                  </Text>
                  {selected ? <Text style={controls.menuTick}>✓</Text> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
