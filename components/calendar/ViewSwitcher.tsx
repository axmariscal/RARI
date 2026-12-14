import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ScheduleView } from "@/types";

const views: ScheduleView[] = ["day", "week", "month"];

export function ViewSwitcher({ value, onChange }: { value: ScheduleView; onChange: (view: ScheduleView) => void }) {
  return (
    <View className="flex-row rounded-full bg-[#E9ECE5] p-1">
      {views.map((view) => {
        const selected = value === view;
        return (
          <Pressable
            key={view}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(view)}
            className="min-w-[72px] items-center rounded-full px-4 py-2"
            style={selected ? styles.selectedTab : undefined}
          >
            <Text className="text-sm font-semibold capitalize" style={selected ? styles.selectedText : styles.unselectedText}>{view}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  selectedTab: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 }
  },
  selectedText: {
    color: "#172A24"
  },
  unselectedText: {
    color: "#6F7C74"
  }
});
