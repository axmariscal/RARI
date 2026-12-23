import { Pressable, Text, View } from "react-native";
import type { Schedule } from "@/components/schedule/useSchedule";
import { formatMiles, fromISODate } from "@/lib/mileage";
import { getWorkoutTitle } from "@/lib/workout";
import type { Workout } from "@/types";

interface Props {
  schedule: Schedule;
  onSelectDate: (date: string) => void;
  emptyLabel?: string;
  /** Seven side-by-side day cards, for wide screens. */
  columns?: boolean;
}

function getDetail(workout?: Workout): string {
  if (!workout) return "";
  if (workout.completed_at) return workout.actual_miles !== null ? `✓ Ran ${formatMiles(workout.actual_miles)} mi` : "✓ Completed";
  // First line of the notes, minus a template label already shown as the title.
  const line = workout.notes.split("\n")[0].replace(`${getWorkoutTitle(workout)} · `, "");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

export function WeekList({ schedule, onSelectDate, emptyLabel = "Nothing planned", columns = false }: Props) {
  const { weekDates, workoutByDate, today } = schedule;
  return (
    <View className={columns ? "flex-row gap-2" : "gap-2"}>
      {weekDates.map((date) => {
        const workout = workoutByDate.get(date);
        const detail = getDetail(workout);
        const miles = workout && workout.planned_miles !== null ? `${formatMiles(workout.planned_miles)} mi` : null;
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            onPress={() => onSelectDate(date)}
            className={`rounded-2xl border bg-white p-4 active:opacity-80 ${columns ? "min-h-[168px] min-w-0 flex-1" : "min-h-[72px] flex-row items-center gap-4"} ${date === today ? "border-magenta" : "border-[#F0E2EA]"}`}
          >
            <View className={columns ? "mb-3" : "w-10"}>
              <Text className="text-xs font-semibold text-muted">{fromISODate(date).toLocaleDateString(undefined, { weekday: "short" })}</Text>
              <Text className="mt-0.5 text-lg font-bold text-ink">{fromISODate(date).getDate()}</Text>
            </View>
            <View className={columns ? "" : "min-w-0 flex-1"}>
              <Text className={workout ? "font-bold text-ink" : "text-muted"}>{workout ? getWorkoutTitle(workout) : emptyLabel}</Text>
              {columns && miles ? <Text className="mt-0.5 font-bold text-ink">{miles}</Text> : null}
              {detail ? <Text numberOfLines={columns ? 3 : 1} className="mt-0.5 text-sm text-muted">{detail}</Text> : null}
            </View>
            {!columns && miles ? <Text className="font-bold text-ink">{miles}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
