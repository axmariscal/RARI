import { Pressable, Text, View } from "react-native";
import type { Workout } from "@/types";
import { formatMiles } from "@/lib/mileage";
import { getActivityLabel, hasWorkoutPlan } from "@/lib/workout";

interface Props {
  workout?: Workout;
  onEdit: () => void;
}

export function DayView({ workout, onEdit }: Props) {
  const planned = workout ? hasWorkoutPlan(workout) : false;
  return (
    <View>
      <View className="min-h-[280px] rounded-3xl border border-[#F0E2EA] bg-white p-6">
        {workout ? (
          <>
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-semibold uppercase tracking-wide text-muted">
                {workout.completed_at ? "Completed run" : getActivityLabel(workout.activity_type)}
              </Text>
              {workout.planned_miles !== null ? (
                <View className="rounded-full bg-blush/50 px-3 py-1.5">
                  <Text className="text-sm font-bold text-magenta">{formatMiles(workout.planned_miles)} planned mi</Text>
                </View>
              ) : null}
            </View>
            {workout.actual_miles !== null ? (
              <Text className="mt-4 text-sm font-semibold text-magenta">{formatMiles(workout.actual_miles)} actual mi</Text>
            ) : null}
            <Text className="mt-5 text-base leading-7 text-ink">{workout.notes || (planned ? "No notes added yet." : "This completed run has no planned workout attached.")}</Text>
          </>
        ) : (
          <View className="flex-1 items-center justify-center py-10">
            <View className="mb-4 h-14 w-14 items-center justify-center rounded-full bg-canvas">
              <Text className="text-2xl text-magenta">＋</Text>
            </View>
            <Text className="text-lg font-bold text-ink">Nothing planned yet</Text>
            <Text className="mt-2 max-w-xs text-center text-sm leading-5 text-muted">This day is open. Plan a run, rest day, or cross-training session.</Text>
          </View>
        )}
        <Pressable onPress={onEdit} className="mt-auto h-12 items-center justify-center rounded-full bg-magenta">
          <Text className="font-semibold text-white">{workout && planned ? "Edit workout" : "Plan a workout"}</Text>
        </Pressable>
      </View>
    </View>
  );
}
