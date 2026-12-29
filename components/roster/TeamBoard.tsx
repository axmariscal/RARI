import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { RosterEntry } from "@/components/roster/useRoster";
import { getBoardWeek, type BoardState } from "@/lib/board";
import { formatMiles, getMonday, getWeekDates } from "@/lib/mileage";

const LIMIT = 10;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

const CELLS: Record<BoardState, { box: string; text: string; label: string }> = {
  done: { box: "bg-primary", text: "text-white", label: "Done" },
  hard: { box: "bg-run-long", text: "text-black", label: "Felt all out" },
  planned: { box: "bg-accent-soft", text: "text-accent", label: "Planned" },
  missed: { box: "border border-dashed border-accent", text: "text-accent", label: "Missed" },
  off: { box: "", text: "", label: "Off" }
};
const LEGEND: BoardState[] = ["done", "planned", "missed", "hard"];

interface Props {
  entries: RosterEntry[];
  today: string;
  onOpen: (athleteId: string, date?: string) => void;
}

/** Every athlete's week side by side. Those needing attention come first. */
export function TeamBoard({ entries, today, onOpen }: Props) {
  const [showAll, setShowAll] = useState(false);
  const todayIndex = getWeekDates(today).indexOf(today);
  const visible = showAll ? entries : entries.slice(0, LIMIT);

  return (
    <View className="mb-6 rounded-3xl border border-line bg-surface px-4 pb-4 pt-3">
      <View className="flex-row items-center">
        <Text accessibilityRole="header" className="w-[84px] text-base font-bold text-ink">This week</Text>
        <View className="flex-1 flex-row gap-1" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {WEEKDAYS.map((day, index) => (
            <Text key={index} className={`flex-1 text-center text-xs ${index === todayIndex ? "font-bold text-accent" : "font-semibold text-muted"}`}>{day}</Text>
          ))}
        </View>
      </View>

      {visible.map((entry) => {
        const days = getBoardWeek(entry.workouts, today, entry.excusedWeeks.includes(getMonday(today)) || entry.report !== undefined);
        return (
          <View key={entry.athlete.id} className="mt-1 flex-row items-center">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${entry.athlete.name}, ${formatMiles(entry.completedMiles)} of ${formatMiles(entry.plannedMiles)} miles this week`}
              onPress={() => onOpen(entry.athlete.id)}
              className="h-11 w-[84px] justify-center pr-2 active:opacity-70"
            >
              <Text numberOfLines={1} className="text-sm font-bold text-ink">{entry.athlete.name.split(/\s+/)[0]}</Text>
              <Text numberOfLines={1} className="text-xs text-muted">{formatMiles(Math.round(entry.completedMiles))} of {formatMiles(Math.round(entry.plannedMiles))} mi</Text>
            </Pressable>
            <View className="flex-1 flex-row gap-1">
              {days.map((day) => {
                const cell = CELLS[day.state];
                return (
                  <Pressable
                    key={day.date}
                    accessibilityRole="button"
                    accessibilityLabel={`${entry.athlete.name}, ${new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long" })}, ${cell.label}${day.text && day.text !== "XT" ? `, ${day.text} miles` : ""}`}
                    onPress={() => onOpen(entry.athlete.id, day.date)}
                    className="h-11 flex-1 justify-center active:opacity-70"
                  >
                    <View className={`h-9 items-center justify-center rounded-lg ${cell.box}`}>
                      {day.state === "off" ? <View className="h-1 w-1 rounded-full bg-faint" /> : <Text className={`text-xs font-bold ${cell.text}`}>{day.text}</Text>}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}

      {visible.length < entries.length ? (
        <Pressable accessibilityRole="button" onPress={() => setShowAll(true)} className="mt-1 h-11 items-center justify-center">
          <Text className="text-sm font-semibold text-accent">Show all {entries.length} athletes</Text>
        </Pressable>
      ) : null}
      <View className="mt-3 flex-row flex-wrap gap-x-4 gap-y-2">
        {LEGEND.map((state) => (
          <View key={state} className="flex-row items-center gap-1.5">
            <View className={`h-3 w-3 rounded ${CELLS[state].box}`} />
            <Text className="text-xs text-muted">{CELLS[state].label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
