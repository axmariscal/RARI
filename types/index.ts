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

export type AnnouncementCategory = "practice" | "race" | "general";

/** What a coach writes. */
export interface AnnouncementDraft {
  category: AnnouncementCategory;
  title: string;
  body: string;
  /** Local date at the event, YYYY-MM-DD. */
  event_date: string | null;
  /** Local 24-hour time at the event, HH:MM. */
  event_time: string | null;
  location: string;
  pinned: boolean;
}

export interface Announcement extends AnnouncementDraft {
  id: string;
  created_at: string;
  updated_at: string;
  confirmedAthleteIds: string[];
}
