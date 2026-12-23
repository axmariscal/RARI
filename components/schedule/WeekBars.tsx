import { Pressable, Text, View } from "react-native";
import { formatMiles, fromISODate } from "@/lib/mileage";
import { getCompletedMiles, getWorkoutTitle } from "@/lib/workout";
import type { Workout } from "@/types";

const BAR_MAX = 40;
const BAR_MIN = 14;

interface Props {
  dates: string[];
  workoutByDate: Map<string, Workout>;
  selectedDate?: string;
  onSelectDate: (date: string) => void;
}

function barMiles(workout?: Workout): number {
  return workout ? workout.planned_miles ?? getCompletedMiles(workout) : 0;
}

// Square-root scale: the longest run never exceeds BAR_MAX, and short days stay
// readable beside it instead of shrinking to stubs.
function barHeight(miles: number, longest: number): number {
  if (miles <= 0) return 4;
  return Math.max(BAR_MIN, Math.sqrt(miles / longest) * BAR_MAX);
}

export function WeekBars({ dates, workoutByDate, selectedDate, onSelectDate }: Props) {
  const longest = Math.max(...dates.map((date) => barMiles(workoutByDate.get(date))), 1);

  return (
    <View className="flex-row gap-1">
      {dates.map((date) => {
        const workout = workoutByDate.get(date);
        const miles = barMiles(workout);
        const height = barHeight(miles, longest);
        const filled = workout && miles > 0 ? Math.min(1, getCompletedMiles(workout) / miles) : 0;
        const selected = date === selectedDate;
        const weekday = fromISODate(date).toLocaleDateString(undefined, { weekday: "long" });
        const label = workout
          ? `${getWorkoutTitle(workout)}${miles > 0 ? `, ${formatMiles(miles)} miles` : ""}${workout.completed_at ? ", completed" : ""}`
          : "nothing planned";
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${weekday}, ${label}`}
            onPress={() => onSelectDate(date)}
            className={`flex-1 items-center justify-end rounded-2xl pb-2 pt-3 ${selected ? "bg-[#F4E8EF]" : ""}`}
          >
            <View className="justify-end" style={{ height: BAR_MAX }}>
              <View className="w-3 justify-end overflow-hidden rounded-full bg-[#E5D3DE]" style={{ height }}>
                <View className="w-3 rounded-full bg-magenta" style={{ height: height * filled }} />
              </View>
            </View>
            <Text className={`mt-2 text-xs ${selected ? "font-bold text-magenta" : "font-medium text-muted"}`}>{weekday.slice(0, 1)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
