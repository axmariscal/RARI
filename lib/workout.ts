import type { RunType, Workout, WorkoutActivityType } from "@/types";

/** The parts of a workout that a new plan doesn't have yet. */
export const NEW_WORKOUT_FIELDS = {
  actual_miles: null,
  completed_at: null,
  effort: null,
  athlete_note: "",
  duration_seconds: null,
  heart_rate: null,
  place: null,
  route: null,
  coach_reply: "",
  coach_replied_at: null,
  release_mode: null,
  release_time: null,
  run_type: null
} satisfies Partial<Workout>;

export const EFFORT_LABELS = ["Very easy", "Easy", "Steady", "Hard", "All out"];

export function getEffortLabel(effort: number): string {
  return EFFORT_LABELS[effort - 1] ?? "";
}

export function getActivityLabel(activityType: WorkoutActivityType): string {
  if (activityType === "rest") return "Rest day";
  if (activityType === "cross_training") return "Cross-training";
  return "Run";
}

export function hasWorkoutPlan(workout: Workout): boolean {
  return workout.activity_type !== "run" || workout.planned_miles !== null;
}

const RUN_TYPE_TITLES: Record<RunType, string> = { easy: "Easy run", workout: "Workout", long: "Long run" };
const TEMPLATE_RUN_TITLES = ["Long run", "Medium-long run", "Recovery run", "Workout", "Double-threshold workout"];

// Workouts have no title field, so reuse the label that schedule templates put
// at the start of the notes ("Long run · relaxed…"). Anything else is just "Run".
export function getWorkoutTitle(workout: Workout): string {
  if (workout.activity_type !== "run") return getActivityLabel(workout.activity_type);
  if (workout.run_type) return RUN_TYPE_TITLES[workout.run_type];
  const label = getNotesLabel(workout.notes);
  return TEMPLATE_RUN_TITLES.includes(label) ? label : "Run";
}

function getNotesLabel(notes: string): string {
  return notes.split("\n")[0].split(" · ")[0].trim();
}

/** The type a run's notes already imply, for runs whose coach didn't pick another. */
export function getRunTypeFromNotes(notes: string): RunType {
  const label = getNotesLabel(notes);
  if (label === "Long run") return "long";
  return label === "Workout" || label === "Double-threshold workout" ? "workout" : "easy";
}

export function getRunType(workout: Pick<Workout, "notes" | "run_type">): RunType {
  return workout.run_type ?? getRunTypeFromNotes(workout.notes);
}

// Miles run, falling back to the plan when a completed run has no logged distance.
export function getCompletedMiles(workout: Workout): number {
  if (!workout.completed_at) return 0;
  return workout.actual_miles ?? workout.planned_miles ?? 0;
}
