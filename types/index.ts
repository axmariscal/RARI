export interface Athlete {
  id: string;
  coach_id?: string;
  auth_user_id?: string | null;
  name: string;
  avatar_url: string | null;
}

export type WorkoutActivityType = "run" | "rest" | "cross_training";

export interface Workout {
  id: string;
  athlete_id: string;
  date: string;
  activity_type: WorkoutActivityType;
  planned_miles: number | null;
  notes: string;
  actual_miles: number | null;
  completed_at: string | null;
}

export type ScheduleView = "day" | "week" | "month";
export type AccountRole = "coach" | "athlete";

export interface LocalData {
  athletes: Athlete[];
  workouts: Workout[];
}
