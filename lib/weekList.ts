import { formatEventTime } from "@/lib/announcements";
import { formatMiles } from "@/lib/mileage";
import { getLockedDetail, getLockedTitle } from "@/lib/release";
import { getCompletedMiles, getWorkoutTitle, hasWorkoutPlan } from "@/lib/workout";
import type { Announcement, LockedWorkout, Workout } from "@/types";

export interface WeekDay {
  date: string;
  title: string;
  /** Smaller lines under the title: when a hidden workout opens, "Today" and team events. */
  lines: string[];
  /** Miles, or "Missed". */
  side: string;
  done: boolean;
}

interface Week {
  dates: string[];
  workouts: Map<string, Workout>;
  locked: LockedWorkout[];
  events: Announcement[];
  selectedDate: string;
  today: string;
}

/** The days of a week worth listing: anything planned, run or happening, plus the selected day. */
export function getWeekDays({ dates, workouts, locked, events, selectedDate, today }: Week): WeekDay[] {
  return dates.flatMap((date) => {
    const workout = workouts.get(date);
    const hidden = workout ? undefined : locked.find((item) => item.date === date);
    const happening = events.filter((event) => event.event_date === date);
    const isRun = workout?.activity_type === "run";
    const resting = !hidden && (!workout || workout.activity_type === "rest");
    if (resting && !happening.length && date !== selectedDate) return [];

    const done = Boolean(workout?.completed_at);
    const missed = isRun && hasWorkoutPlan(workout) && !done && date < today;
    const miles = !isRun ? null : done ? workout.actual_miles ?? workout.planned_miles : workout.planned_miles;
    return [{
      date,
      title: hidden ? getLockedTitle(hidden) : workout ? getWorkoutTitle(workout) : "Nothing planned",
      lines: [
        ...(date === today ? ["Today"] : []),
        ...(hidden ? [getLockedDetail(hidden)] : []),
        ...happening.map((event) => event.event_time ? `${event.title}, ${formatEventTime(event.event_time)}` : event.title)
      ],
      side: missed ? "Missed" : miles !== null ? `${formatMiles(done ? getCompletedMiles(workout!) : miles)} mi` : "",
      done
    }];
  });
}
