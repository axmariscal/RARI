import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import type { Schedule } from "@/components/schedule/useSchedule";
import { useMessages } from "@/lib/MessagesContext";
import { fromISODate } from "@/lib/mileage";
import { getWeekDays } from "@/lib/weekList";

interface Props {
  schedule: Schedule;
  /** What opens under the selected day. */
  children: ReactNode;
}

/** The selected week as a list. Tapping a day opens it in place. */
export function WeekList({ schedule: { today, locked, weekDates, workoutByDate, selectedDate, setSelectedDate }, children }: Props) {
  const { announcements } = useMessages();
  const days = getWeekDays({ dates: weekDates, workouts: workoutByDate, locked, events: announcements, selectedDate, today });
  return (
    <View className="overflow-hidden rounded-3xl border border-line bg-surface">
      {days.map((day, index) => {
        const selected = day.date === selectedDate;
        const date = fromISODate(day.date);
        return (
          <View key={day.date} className={index ? "border-t border-line" : ""}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected, expanded: selected }}
              accessibilityLabel={[date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }), day.title, day.side, day.done ? "done" : "", ...day.lines].filter(Boolean).join(", ")}
              onPress={() => setSelectedDate(day.date)}
              className="min-h-16 flex-row items-center gap-3 px-4 py-2.5 active:opacity-70"
            >
              <View className="w-10">
                <Text numberOfLines={1} maxFontSizeMultiplier={1.4} className="text-xs text-muted">{date.toLocaleDateString(undefined, { weekday: "short" })}</Text>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.4} className="text-lg font-bold leading-6 text-ink">{date.getDate()}</Text>
              </View>
              <View className="min-w-0 flex-1">
                <Text className={`text-base font-semibold ${selected ? "text-accent" : "text-ink"}`}>{day.title}</Text>
                {day.lines.map((line) => <Text key={line} className="text-sm leading-5 text-muted">{line}</Text>)}
              </View>
              {day.side ? <Text className="text-sm text-muted">{day.side}{day.done ? " ✓" : ""}</Text> : null}
            </Pressable>
            {selected ? <View className="px-4 pb-4">{children}</View> : null}
          </View>
        );
      })}
    </View>
  );
}
