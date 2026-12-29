import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { formatMiles } from "@/lib/mileage";
import { getWorkoutTitle } from "@/lib/workout";
import type { Workout } from "@/types";

interface Props {
  workout?: Workout;
  emptyMessage: string;
  /** Shown when the coach wrote no notes. */
  noNotesMessage?: string;
  /** Main action for the day. */
  action?: ReactNode;
}

/** One day's workout: what it is, how far, and the coach's notes. */
export function WorkoutSummary({ workout, emptyMessage, noNotesMessage = "No notes for this one.", action }: Props) {
  const status = workout?.completed_at ? "Completed" : workout?.activity_type === "run" ? "Planned" : null;
  return (
    <View className="rounded-3xl border border-line bg-surface p-5">
      <Text accessibilityRole="header" className="text-2xl font-bold tracking-tight text-ink">{workout ? getWorkoutTitle(workout) : "Nothing planned"}</Text>
      {workout && (workout.planned_miles !== null || status) ? (
        <View className="mt-1 flex-row items-baseline gap-3">
          {workout.planned_miles !== null ? <Text className="text-xl font-bold text-accent">{formatMiles(workout.planned_miles)} mi</Text> : null}
          {status ? <Text className="text-sm font-semibold text-muted">{status}</Text> : null}
        </View>
      ) : null}
      <Text className={`mt-4 text-base leading-7 ${workout?.notes ? "text-ink" : "text-muted"}`}>
        {workout ? workout.notes || noNotesMessage : emptyMessage}
      </Text>
      {action ? <View className="mt-5">{action}</View> : null}
    </View>
  );
}
