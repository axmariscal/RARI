import type { Workout, WorkoutActivityType } from "@/types";

export function getActivityLabel(activityType: WorkoutActivityType): string {
  if (activityType === "rest") return "Rest day";
  if (activityType === "cross_training") return "Cross-training";
  return "Run";
}

export function hasWorkoutPlan(workout: Workout): boolean {
  return workout.activity_type !== "run" || workout.planned_miles !== null;
}
