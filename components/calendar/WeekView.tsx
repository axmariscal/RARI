import { Pressable, Text, View } from "react-native";
import type { Workout } from "@/types";
import { formatMiles, fromISODate, mileageBetween } from "@/lib/mileage";

interface Props {
  dates: string[];
  workouts: Workout[];
  onSelectDate: (date: string) => void;
}

export function WeekView({ dates, workouts, onSelectDate }: Props) {
  const total = mileageBetween(workouts, dates[0], dates[dates.length - 1]);
  const byDate = new Map(workouts.map((workout) => [workout.date, workout]));

  return (
    <View>
      <View className="mb-4 flex-row items-center justify-between rounded-3xl bg-forest px-5 py-5">
        <View>
          <Text className="text-sm font-medium text-white/75">Weekly mileage</Text>
          <Text className="mt-1 text-3xl font-bold text-white">{formatMiles(total)} <Text className="text-base font-medium text-white/75">mi</Text></Text>
        </View>
        <View className="h-12 w-12 items-center justify-center rounded-full bg-white/15">
          <Text className="text-xl text-white">↗</Text>
        </View>
      </View>
      <View className="gap-2">
        {dates.map((date) => {
          const workout = byDate.get(date);
          const dateObj = fromISODate(date);
          return (
            <Pressable
              key={date}
              onPress={() => onSelectDate(date)}
              className="flex-row items-center gap-4 rounded-2xl border border-[#E6E9E1] bg-white p-4 active:opacity-80"
              accessibilityRole="button"
              accessibilityLabel={`Edit workout for ${date}`}
            >
              <View className="w-14">
                <Text className="text-xs font-semibold uppercase text-muted">{dateObj.toLocaleDateString(undefined, { weekday: "short" })}</Text>
                <Text className="mt-1 text-lg font-bold text-ink">{dateObj.getDate()}</Text>
              </View>
              <View className="h-10 w-px bg-[#E6E9E1]" />
              <View className="min-w-0 flex-1">
                {workout ? (
                  <>
                    <Text className="font-bold text-ink">{formatMiles(workout.planned_miles)} miles</Text>
                    <Text numberOfLines={2} className="mt-1 text-sm leading-5 text-muted">{workout.notes || "No notes added yet."}</Text>
                  </>
                ) : (
                  <Text className="text-sm font-medium text-muted">Rest day <Text className="text-forest">· Plan workout</Text></Text>
                )}
              </View>
              <Text className="text-xl text-muted">›</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
