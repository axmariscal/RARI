import { Pressable, Text, View } from "react-native";
import { DayDot } from "@/components/calendar/WeekRow";
import type { RosterEntry } from "@/components/roster/useRoster";
import { getBoardWeek, type BoardState } from "@/lib/board";
import type { DayMark } from "@/lib/calendar";
import { formatMiles, getMonday, getWeekDates } from "@/lib/mileage";
import { needsCare } from "@/lib/roster";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const MARKS: Record<Exclude<BoardState, "off">, DayMark> = {
  done: { kind: "easy", done: true, missed: false, label: "done" },
  hard: { kind: "easy", done: true, missed: false, label: "done" },
  planned: { kind: "easy", done: false, missed: false, label: "planned" },
  missed: { kind: "easy", done: false, missed: true, label: "missed" }
};

interface Props {
  entries: RosterEntry[];
  today: string;
  onOpen: (athleteId: string, date?: string) => void;
}

/** Everyone in one list: how they are doing, and their week as dots. Those needing attention come first. */
export function RosterList({ entries, today, onOpen }: Props) {
  const todayIndex = getWeekDates(today).indexOf(today);
  return (
    <View className="mb-6">
      <View className="mb-2 mt-2 flex-row items-center px-4">
        <Text accessibilityRole="header" className="flex-1 text-base font-bold text-ink">This week</Text>
        <View className="w-[132px] flex-row" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {WEEKDAYS.map((day, index) => <Text key={index} maxFontSizeMultiplier={1.4} className={`flex-1 text-center text-xs ${index === todayIndex ? "font-bold text-accent" : "font-semibold text-muted"}`}>{day}</Text>)}
        </View>
      </View>
      <View className="overflow-hidden rounded-3xl border border-line bg-surface">
        {entries.map((entry, index) => {
          const { athlete, status, completedMiles, plannedMiles } = entry;
          const days = getBoardWeek(entry.workouts, today, entry.excusedWeeks.includes(getMonday(today)) || entry.report !== undefined);
          return (
            <Pressable
              key={athlete.id}
              accessibilityRole="button"
              accessibilityLabel={`${athlete.name}. ${status.label}. ${formatMiles(completedMiles)} of ${formatMiles(plannedMiles)} miles this week`}
              onPress={() => onOpen(athlete.id, status.date)}
              className={`min-h-[68px] flex-row items-center px-4 py-3 active:opacity-70 ${index ? "border-t border-line" : ""}`}
            >
              <View className="min-w-0 flex-1 pr-3">
                <Text numberOfLines={1} className="text-base font-semibold text-ink">{athlete.name}</Text>
                <Text numberOfLines={3} className={`mt-0.5 text-sm leading-5 ${needsCare(status) ? "font-medium text-warm-ink" : "text-muted"}`}>{status.label}</Text>
              </View>
              <View className="w-[132px] flex-row">
                {days.map((day) => (
                  <View key={day.date} className="h-3 flex-1 items-center justify-center">
                    {day.state === "off" ? <View className="h-[3px] w-[3px] rounded-full bg-faint" /> : <DayDot mark={MARKS[day.state]} />}
                  </View>
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
