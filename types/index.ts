export interface Athlete {
  id: string;
  coach_id?: string;
  name: string;
  avatar_url: string | null;
}

export interface Workout {
  id: string;
  athlete_id: string;
  date: string;
  planned_miles: number;
  notes: string;
}

export type ScheduleView = "day" | "week" | "month";

export interface LocalData {
  athletes: Athlete[];
  workouts: Workout[];
}
