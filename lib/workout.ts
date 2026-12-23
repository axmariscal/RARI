import type { Workout, WorkoutActivityType } from "@/types";

export function getActivityLabel(activityType: WorkoutActivityType): string {
  if (activityType === "rest") return "Rest day";
  if (activityType === "cross_training") return "Cross-training";
  return "Run";
}

export function hasWorkoutPlan(workout: Workout): boolean {
  return workout.activity_type !== "run" || workout.planned_miles !== null;
}

const TEMPLATE_RUN_TITLES = ["Long run", "Medium-long run", "Recovery run", "Workout", "Double-threshold workout"];

// Workouts have no title field, so reuse the label that schedule templates put
// at the start of the notes ("Long run · relaxed…"). Anything else is just "Run".
export function getWorkoutTitle(workout: Workout): string {
  if (workout.activity_type !== "run") return getActivityLabel(workout.activity_type);
  const label = workout.notes.split("\n")[0].split(" · ")[0].trim();
  return TEMPLATE_RUN_TITLES.includes(label) ? label : "Run";
}

// Miles run, falling back to the plan when a completed run has no logged distance.
export function getCompletedMiles(workout: Workout): number {
  if (!workout.completed_at) return 0;
  return workout.actual_miles ?? workout.planned_miles ?? 0;
}
