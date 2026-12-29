import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import type { DayMark } from "@/lib/calendar";
import { getWeekDates } from "@/lib/mileage";

export const ROW_HEIGHT = 48;

/** The mark under a date. Each kind has its own shape as well as its own colour. */
export function KindMark({ kind, missed = false }: Pick<DayMark, "kind"> & { missed?: boolean }) {
  if (kind === "rest") return null;
  const shape = kind === "workout" ? "w-3.5 rounded-full" : kind === "long" ? "w-6 rounded-full" : kind === "cross" ? "w-1.5 rounded-[1px]" : "w-1.5 rounded-full";
  const fill = { easy: "bg-run-easy", workout: "bg-run-workout", long: "bg-run-long", cross: "bg-cross", hidden: "bg-faint" }[kind];
  const line = { easy: "border-run-easy", workout: "border-run-workout", long: "border-run-long", cross: "border-cross", hidden: "border-faint" }[kind];
  return <View className={`h-1.5 ${shape} ${missed ? `border ${line}` : fill}`} />;
}

interface Props {
  /** The Monday this row starts on. */
  weekStart: string;
  marks: Map<string, DayMark>;
  /** Null when the selected day isn't in this row. */
  selectedDate: string | null;
  today: string;
  /** YYYY-MM. Days outside it are faded. Leave out to show every day the same. */
  month?: string;
  onSelect: (date: string) => void;
}

/** Seven days of the calendar. Redraws only when something in this week changes. */
export const WeekRow = memo(function WeekRow({ weekStart, marks, selectedDate, today, month, onSelect }: Props) {
  return (
    <View className="flex-row" style={{ height: ROW_HEIGHT }}>
      {getWeekDates(weekStart).map((date) => {
        const mark = marks.get(date);
        const selected = date === selectedDate;
        const outside = month !== undefined && !date.startsWith(month);
        const spoken = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${date === today ? "Today, " : ""}${spoken}, ${mark?.label ?? "nothing planned"}`}
            onPress={() => onSelect(date)}
            className={`flex-1 items-center pt-1 ${outside ? "opacity-30" : ""}`}
          >
            <View className={`h-8 w-8 items-center justify-center rounded-full ${selected ? "bg-primary" : ""}`}>
              <Text className={`text-base ${selected ? "font-bold text-white" : date === today ? "font-bold text-accent" : "text-ink"}`}>{Number(date.slice(8))}</Text>
            </View>
            <View className="mt-0.5 h-1.5 justify-center">{mark ? <KindMark kind={mark.kind} missed={mark.missed} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
  );
});
