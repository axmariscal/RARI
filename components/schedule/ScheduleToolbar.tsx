import { Pressable, Text, View } from "react-native";
import type { Schedule } from "@/components/schedule/useSchedule";
import type { ScheduleView } from "@/types";

const views: ScheduleView[] = ["day", "week", "month"];

export function ScheduleToolbar({ schedule }: { schedule: Schedule }) {
  const { view, setView, navigate, selectedDate, setSelectedDate, today } = schedule;
  return (
    <View className="flex-row items-center">
      <Pressable accessibilityRole="button" accessibilityLabel={`Previous ${view}`} onPress={() => navigate(-1)} className="-ml-3 h-11 w-11 items-center justify-center">
        <Text className="text-2xl text-magenta">‹</Text>
      </Pressable>
      <View className="h-11 max-w-md flex-1 flex-row rounded-full bg-[#F4E8EF] p-1" accessibilityRole="tablist">
        {views.map((item) => {
          const selected = item === view;
          return (
            <Pressable
              key={item}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setView(item)}
              className={`flex-1 items-center justify-center rounded-full ${selected ? "bg-white" : ""}`}
            >
              <Text className={`text-sm font-semibold capitalize ${selected ? "text-ink" : "text-muted"}`}>{item}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Next ${view}`} onPress={() => navigate(1)} className={`h-11 w-11 items-center justify-center ${selectedDate === today ? "-mr-3" : ""}`}>
        <Text className="text-2xl text-magenta">›</Text>
      </Pressable>
      {selectedDate !== today ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Back to today" onPress={() => setSelectedDate(today)} className="h-11 justify-center pl-1">
          <Text className="text-sm font-semibold text-magenta">Today</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
