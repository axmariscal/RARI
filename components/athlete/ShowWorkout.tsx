import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { WorkoutSummary } from "@/components/schedule/WorkoutSummary";
import type { Workout } from "@/types";

/** The plan for a finished run, tucked away until it's wanted. */
export function ShowWorkout({ workout }: { workout: Workout }) {
  const [open, setOpen] = useState(false);
  return (
    <View className="mb-3">
      {open ? <WorkoutSummary workout={workout} emptyMessage="" /> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} className="h-11 items-center justify-center">
        <Text className="text-sm font-semibold text-accent">{open ? "Hide the workout" : "Show the workout"}</Text>
      </Pressable>
    </View>
  );
}
