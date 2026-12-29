import { Pressable, Text, View } from "react-native";
import { getDayMarks, type DayKind } from "@/lib/calendar";
import { formatMiles, fromISODate } from "@/lib/mileage";
import { getCompletedMiles } from "@/lib/workout";
import type { LockedWorkout, Workout } from "@/types";

interface Props {
  dates: string[];
  today: string;
  workoutByDate: Map<string, Workout>;
  locked: LockedWorkout[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

/** The calendar's colours: pale while planned, full once the run is done. */
const COLORS: Record<Exclude<DayKind, "rest">, { planned: string; done: string; doneText: string; missed: string }> = {
  easy: { planned: "bg-run-easy/25", done: "bg-run-easy", doneText: "text-ink", missed: "border-run-easy" },
  workout: { planned: "bg-run-workout/20", done: "bg-run-workout", doneText: "text-canvas", missed: "border-run-workout" },
  long: { planned: "bg-run-long/25", done: "bg-run-long", doneText: "text-black", missed: "border-run-long" },
  cross: { planned: "bg-cross/25", done: "bg-cross", doneText: "text-ink", missed: "border-cross" },
  hidden: { planned: "bg-control", done: "bg-control", doneText: "text-muted", missed: "border-line" }
};

function getText(kind: DayKind, workout?: Workout): string {
  if (kind === "hidden") return "?";
  if (kind === "cross") return "XT";
  return workout ? formatMiles(workout.completed_at ? getCompletedMiles(workout) : workout.planned_miles ?? 0) : "";
}

/** Seven days as squares with their miles. Tap one to see that day. */
export function WeekSquares({ dates, today, workoutByDate, locked, selectedDate, onSelectDate }: Props) {
  const marks = getDayMarks(dates.flatMap((date) => workoutByDate.get(date) ?? []), locked.filter((item) => dates.includes(item.date)), today);
  return (
    <View className="flex-row gap-1">
      {dates.map((date) => {
        const mark = marks.get(date);
        const workout = workoutByDate.get(date);
        const selected = date === selectedDate;
        const done = Boolean(workout?.completed_at);
        const color = mark && mark.kind !== "rest" ? COLORS[mark.kind] : null;
        const weekday = fromISODate(date).toLocaleDateString(undefined, { weekday: "long" });
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${weekday}, ${mark?.label ?? "nothing planned"}`}
            onPress={() => onSelectDate(date)}
            className="flex-1 items-center active:opacity-70"
          >
            <Text className={`mb-1.5 text-xs ${selected ? "font-bold text-accent" : "font-medium text-muted"}`}>{weekday.slice(0, 1)}</Text>
            <View className={`w-full rounded-xl border-2 p-0.5 ${selected ? "border-accent" : "border-transparent"}`}>
              <View className={`h-9 items-center justify-center rounded-lg ${!color ? "" : mark?.missed ? `border border-dashed ${color.missed}` : done ? color.done : color.planned}`}>
                {color && mark
                  ? <Text numberOfLines={1} adjustsFontSizeToFit className={`text-sm font-bold ${done ? color.doneText : mark.kind === "hidden" ? "text-muted" : "text-ink"}`}>{getText(mark.kind, workout)}</Text>
                  : <View className="h-1 w-1 rounded-full bg-faint" />}
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
