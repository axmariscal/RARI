import { addDays, fromISODate, getMonday, toISODate } from "@/lib/mileage";
import { getActivityLabel } from "@/lib/workout";
import type { CoachSettings, LockedWorkout, Workout } from "@/types";

export const DEFAULT_SETTINGS: CoachSettings = {
  time_zone: "UTC",
  release_mode: "immediate",
  release_weekday: 6,
  release_time: "18:00",
  release_preview: "type",
  planning_rhythm: "weekly",
  summary_enabled: true,
  summary_time: "08:00",
  quick_replies: null
};

export function getDeviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/** How far a time zone is ahead of UTC at a given moment, in milliseconds. */
function getOffset(moment: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"
  }).formatToParts(moment);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - Math.floor(moment / 1000) * 1000;
}

/** The moment a date and HH:MM happen in a time zone. */
export function getZonedMoment(date: string, time: string, timeZone: string): Date {
  const local = Date.parse(`${date}T${time.slice(0, 5)}:00Z`);
  const guess = local - getOffset(local, timeZone);
  // The offset can differ at the guess when clocks change that day.
  return new Date(local - getOffset(guess, timeZone));
}

/**
 * When a workout opens for its athlete: a moment, "now", or "manual" for coaches who release it themselves.
 * Mirrors get_release_moment in supabase/schema.sql, which is what actually hides the workout.
 */
export function getRelease(workout: Pick<Workout, "date" | "release_mode" | "release_time">, settings: CoachSettings): Date | "now" | "manual" {
  const mode = workout.release_mode ?? settings.release_mode;
  const time = (workout.release_mode ? workout.release_time : null) ?? settings.release_time;
  if (mode === "immediate") return "now";
  if (mode === "manual") return "manual";
  const date = mode === "weekly"
    ? addDays(getMonday(workout.date), settings.release_weekday - 7)
    : mode === "night_before" ? addDays(workout.date, -1) : workout.date;
  return getZonedMoment(date, time, settings.time_zone);
}

export function isReleased(workout: Workout, settings: CoachSettings, now: Date): boolean {
  if (workout.activity_type === "rest" || workout.completed_at || workout.date < toISODate(now)) return true;
  const release = getRelease(workout, settings);
  return release === "now" || (release !== "manual" && release <= now);
}

/**
 * What an athlete may see of their own workouts. The database does this for real accounts (see
 * get_locked_workouts in supabase/schema.sql); this is for demo mode, which has no database.
 */
export function splitReleased(workouts: Workout[], settings: CoachSettings, now: Date): { visible: Workout[]; locked: LockedWorkout[] } {
  const hidden = workouts.filter((workout) => !isReleased(workout, settings, now));
  return {
    visible: workouts.filter((workout) => !hidden.includes(workout)),
    locked: settings.release_preview === "nothing" ? [] : hidden.map((workout) => {
      const release = getRelease(workout, settings);
      return {
        date: workout.date,
        activity_type: settings.release_preview === "type" ? workout.activity_type : null,
        releases_at: release instanceof Date ? release.toISOString() : null
      };
    })
  };
}

/** "6 PM today", "6 AM Thursday" or "6 PM Jan 10". */
export function formatMoment(moment: Date, now: Date): string {
  const time = moment.toLocaleTimeString(undefined, moment.getMinutes() ? { hour: "numeric", minute: "2-digit" } : { hour: "numeric" });
  const day = toISODate(moment);
  const today = toISODate(now);
  if (day === today) return `${time} today`;
  if (day === addDays(today, 1)) return `${time} tomorrow`;
  const label = day > today && day < addDays(today, 7)
    ? moment.toLocaleDateString(undefined, { weekday: "long" })
    : moment.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `${time} ${label}`;
}

export function formatClock(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, minutes ? { hour: "numeric", minute: "2-digit" } : { hour: "numeric" });
}

export function describeSettings(settings: CoachSettings): string {
  const time = formatClock(settings.release_time);
  if (settings.release_mode === "immediate") return "Right away";
  if (settings.release_mode === "manual") return "When you release them";
  if (settings.release_mode === "night_before") return `${time} the night before`;
  if (settings.release_mode === "day_of") return `${time} on the day`;
  const weekday = fromISODate(addDays("2024-01-01", settings.release_weekday)).toLocaleDateString(undefined, { weekday: "long" });
  return `${weekday} at ${time} for the week ahead`;
}

export function getLockedTitle(locked: LockedWorkout): string {
  return locked.activity_type ? getActivityLabel(locked.activity_type) : "Training";
}

export function getLockedDetail(locked: LockedWorkout): string {
  return locked.releases_at ? `Details at ${formatMoment(new Date(locked.releases_at), new Date())}` : "Your coach will share the details";
}
