export interface Athlete {
  id: string;
  coach_id?: string;
  auth_user_id?: string | null;
  name: string;
  avatar_url: string | null;
}

export type WorkoutActivityType = "run" | "rest" | "cross_training";

/** Latitude and longitude. */
export type RoutePoint = [number, number];
export type RunPlace = "outside" | "treadmill" | "track";
export type RunDetails = Pick<Workout, "duration_seconds" | "heart_rate" | "place">;
export type RunType = "easy" | "workout" | "long";

export interface Workout {
  id: string;
  athlete_id: string;
  date: string;
  activity_type: WorkoutActivityType;
  planned_miles: number | null;
  notes: string;
  /** Set when the coach picks a type that the notes don't already say. */
  run_type: RunType | null;
  actual_miles: number | null;
  completed_at: string | null;
  /** How the run felt, from 1 (very easy) to 5 (all out). */
  effort: number | null;
  athlete_note: string;
  duration_seconds: number | null;
  /** Average beats per minute. */
  heart_rate: number | null;
  place: RunPlace | null;
  /** Where it went. Only demo runs have one until watches are connected. */
  route: RoutePoint[] | null;
  coach_reply: string;
  coach_replied_at: string | null;
  /** When the athlete can see this workout. Null follows the coach's setting. */
  release_mode: WorkoutReleaseMode | null;
  /** HH:MM, for the modes that open at a set time. */
  release_time: string | null;
}

export type WorkoutReleaseMode = "immediate" | "night_before" | "day_of" | "manual";
export type ReleaseMode = WorkoutReleaseMode | "weekly";
export type ReleasePreview = "type" | "exists" | "nothing";

/** How a finished run seems to have gone, which decides the replies on offer. */
export type ReplyMood = "good" | "hard" | "concern" | "missed";
export type QuickReplies = Record<ReplyMood, string[]>;

export interface CoachSettings {
  time_zone: string;
  release_mode: ReleaseMode;
  /** 0 is Monday. */
  release_weekday: number;
  release_time: string;
  release_preview: ReleasePreview;
  planning_rhythm: "weekly" | "monthly";
  summary_enabled: boolean;
  summary_time: string;
  /** The coach's own wording, or null for the standard replies. */
  quick_replies: QuickReplies | null;
}

/** What an athlete may know about a workout that hasn't opened yet. */
export interface LockedWorkout {
  date: string;
  activity_type: WorkoutActivityType | null;
  releases_at: string | null;
}

export type ReportKind = "injury" | "illness" | "away";

export interface AthleteReport {
  id: string;
  athlete_id: string;
  kind: ReportKind;
  note: string;
  created_at: string;
  acknowledged_at: string | null;
  coach_reply: string;
  resolved_at: string | null;
}

export interface WeekPass {
  athlete_id: string;
  week_start: string;
}

export interface GoalRace {
  athlete_id: string;
  name: string;
  race_date: string;
}

export type AccountRole = "coach" | "athlete";

export interface LocalData {
  athletes: Athlete[];
  workouts: Workout[];
}

export type AnnouncementCategory = "practice" | "race" | "meeting" | "meetup" | "general";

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

/** A message with a date is an event: it is listed by date, and athletes say if they are going. */
export interface Announcement extends AnnouncementDraft {
  id: string;
  created_at: string;
  updated_at: string;
  confirmedAthleteIds: string[];
  /** Who said they are going (true) or can't make it (false), by athlete. Events only. */
  answers: Record<string, boolean>;
}
